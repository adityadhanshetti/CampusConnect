package com.campusconnect.service;

import com.campusconnect.dto.MiscDtos.AdminDashboard;
import com.campusconnect.dto.MiscDtos.AdminStudentRow;
import com.campusconnect.enums.AccountStatus;
import com.campusconnect.enums.CollaborationStatus;
import com.campusconnect.enums.HelpRequestStatus;
import com.campusconnect.enums.ReportStatus;
import com.campusconnect.enums.RequestStatus;
import com.campusconnect.enums.Role;
import com.campusconnect.exception.ApiException;
import com.campusconnect.model.HelpRequest;
import com.campusconnect.model.StudentProfile;
import com.campusconnect.model.User;
import com.campusconnect.repository.CollaborationRepository;
import com.campusconnect.repository.CollaborationRequestRepository;
import com.campusconnect.repository.DiscussionRepository;
import com.campusconnect.repository.HelpRequestRepository;
import com.campusconnect.repository.ReportRepository;
import com.campusconnect.repository.StudentProfileRepository;
import com.campusconnect.repository.TeamRequirementRepository;
import com.campusconnect.repository.UserRepository;
import com.campusconnect.util.PageResponse;
import com.campusconnect.util.Queries;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

@Service
public class AdminService {

    private final UserRepository users;
    private final StudentProfileRepository profiles;
    private final HelpRequestRepository helpRequests;
    private final CollaborationRepository collaborations;
    private final CollaborationRequestRepository requests;
    private final DiscussionRepository discussions;
    private final TeamRequirementRepository teams;
    private final ReportRepository reports;
    private final MongoTemplate mongo;
    private final NotificationService notifications;

    public AdminService(UserRepository users, StudentProfileRepository profiles, HelpRequestRepository helpRequests,
                        CollaborationRepository collaborations, CollaborationRequestRepository requests,
                        DiscussionRepository discussions, TeamRequirementRepository teams, ReportRepository reports,
                        MongoTemplate mongo, NotificationService notifications) {
        this.users = users;
        this.profiles = profiles;
        this.helpRequests = helpRequests;
        this.collaborations = collaborations;
        this.requests = requests;
        this.discussions = discussions;
        this.teams = teams;
        this.reports = reports;
        this.mongo = mongo;
        this.notifications = notifications;
    }

    public AdminDashboard dashboard() {
        Map<String, Long> totals = new LinkedHashMap<>();
        totals.put("totalUsers", users.count());
        totals.put("students", users.countByRole(Role.STUDENT));
        totals.put("suspended", users.countByStatus(AccountStatus.SUSPENDED));
        totals.put("mentors", profiles.countByMentorTrue());
        totals.put("openHelpRequests", helpRequests.countByStatus(HelpRequestStatus.OPEN));
        totals.put("activeProjects", collaborations.countByStatus(CollaborationStatus.ACTIVE));
        totals.put("completedProjects", collaborations.countByStatus(CollaborationStatus.COMPLETED));
        totals.put("totalHelpRequests", helpRequests.count());
        totals.put("pendingRequests", requests.countByStatus(RequestStatus.PENDING));
        totals.put("totalRequests", requests.count());
        totals.put("discussions", discussions.count());
        totals.put("teams", teams.count());
        totals.put("openReports", reports.countByStatus(ReportStatus.OPEN));

        var agg = Aggregation.newAggregation(
                Aggregation.group("category").count().as("count"),
                Aggregation.sort(Sort.Direction.DESC, "count"),
                Aggregation.limit(6));
        List<Map<String, Object>> categories = new ArrayList<>();
        for (Map<?, ?> row : mongo.aggregate(agg, HelpRequest.class, Map.class).getMappedResults()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("category", row.get("_id"));
            m.put("count", row.get("count"));
            categories.add(m);
        }

        // Signups for the last 14 days, counted per calendar day (UTC)
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate from = today.minusDays(13);
        Map<LocalDate, Long> perDay = new LinkedHashMap<>();
        for (int i = 0; i < 14; i++) {
            perDay.put(from.plusDays(i), 0L);
        }
        Query q = Query.query(Criteria.where("createdAt").gte(from.atStartOfDay().toInstant(ZoneOffset.UTC)));
        for (User u : mongo.find(q, User.class)) {
            LocalDate d = u.createdAt.atZone(ZoneOffset.UTC).toLocalDate();
            perDay.computeIfPresent(d, (k, v) -> v + 1);
        }
        List<Map<String, Object>> signups = new ArrayList<>();
        perDay.forEach((d, n) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("date", d.toString());
            m.put("count", n);
            signups.add(m);
        });
        return new AdminDashboard(totals, categories, signups);
    }

    public PageResponse<AdminStudentRow> students(String q, AccountStatus status, int page, int size) {
        List<Criteria> filters = new ArrayList<>();
        if (status != null) {
            filters.add(Criteria.where("status").is(status));
        }
        if (q != null && !q.isBlank()) {
            Pattern p = Queries.contains(q);
            filters.add(new Criteria().orOperator(Criteria.where("fullName").regex(p), Criteria.where("email").regex(p),
                    Criteria.where("college").regex(p), Criteria.where("department").regex(p),
                    Criteria.where("rollNumber").regex(p)));
        }
        Query query = filters.isEmpty() ? new Query() : new Query(new Criteria().andOperator(filters.toArray(new Criteria[0])));
        long total = mongo.count(query, User.class);
        Pageable pageable = PageRequest.of(Math.max(page, 0), Queries.clampSize(size), Sort.by(Sort.Direction.DESC, "createdAt"));
        List<User> found = mongo.find(query.with(pageable), User.class);
        return PageResponse.of(found.stream().map(u -> new AdminStudentRow(u.id, u.fullName, u.email, u.college,
                u.department, u.academicYear, u.role, u.status, u.emailVerified, u.createdAt, u.lastLoginAt)).toList(),
                pageable.getPageNumber(), pageable.getPageSize(), total);
    }

    /** Suspends or reactivates a student. Suspended students cannot sign in and vanish from search. */
    public void setStatus(String adminId, String userId, AccountStatus status) {
        if (adminId.equals(userId)) {
            throw ApiException.badRequest("You cannot change your own account status");
        }
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("Account not found"));
        if (u.role == Role.ADMIN) {
            throw ApiException.forbidden("Administrator accounts cannot be suspended here");
        }
        u.status = status;
        users.save(u);
        profiles.findByUserId(userId).ifPresent((StudentProfile p) -> {
            p.hidden = status == AccountStatus.SUSPENDED;
            profiles.save(p);
        });
        if (status == AccountStatus.ACTIVE) {
            notifications.notify(userId, com.campusconnect.enums.NotificationType.SYSTEM, "Account reactivated",
                    "Your account is active again.", "/dashboard");
        }
    }
}
