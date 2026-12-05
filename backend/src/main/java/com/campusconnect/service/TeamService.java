package com.campusconnect.service;

import com.campusconnect.dto.CommunityDtos.*;
import com.campusconnect.dto.ProfileDtos.StudentCard;
import com.campusconnect.enums.ApplicationStatus;
import com.campusconnect.enums.NotificationType;
import com.campusconnect.enums.TeamStatus;
import com.campusconnect.exception.ApiException;
import com.campusconnect.mapper.DtoMapper;
import com.campusconnect.model.RoleSlot;
import com.campusconnect.model.TeamApplication;
import com.campusconnect.model.TeamRequirement;
import com.campusconnect.repository.TeamApplicationRepository;
import com.campusconnect.repository.TeamRequirementRepository;
import com.campusconnect.util.PageResponse;
import com.campusconnect.util.Queries;
import com.campusconnect.util.TextUtil;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

@Service
public class TeamService {

    private final TeamRequirementRepository teams;
    private final TeamApplicationRepository applications;
    private final DtoMapper mapper;
    private final MongoTemplate mongo;
    private final NotificationService notifications;

    public TeamService(TeamRequirementRepository teams, TeamApplicationRepository applications, DtoMapper mapper,
                       MongoTemplate mongo, NotificationService notifications) {
        this.teams = teams;
        this.applications = applications;
        this.mapper = mapper;
        this.mongo = mongo;
        this.notifications = notifications;
    }

    public TeamResponse create(String leaderId, TeamRequest req) {
        TeamRequirement t = new TeamRequirement();
        t.leaderId = leaderId;
        t.memberIds = new ArrayList<>(List.of(leaderId));
        applyRequest(t, req);
        return toResponse(List.of(teams.save(t)), leaderId).get(0);
    }

    public TeamResponse update(String userId, String id, TeamRequest req) {
        TeamRequirement t = require(id);
        assertLeader(t, userId);
        // keep the number of people already placed in each role
        Map<String, Integer> filled = new HashMap<>();
        t.roles.forEach(r -> filled.put(r.title.toLowerCase(), r.filled));
        applyRequest(t, req);
        for (RoleSlot r : t.roles) {
            r.filled = Math.min(r.count, filled.getOrDefault(r.title.toLowerCase(), 0));
        }
        refreshStatus(t);
        return toResponse(List.of(teams.save(t)), userId).get(0);
    }

    public void delete(String userId, String id, boolean asAdmin) {
        TeamRequirement t = require(id);
        if (!asAdmin) {
            assertLeader(t, userId);
        }
        applications.deleteByTeamId(id);
        teams.delete(t);
    }

    public TeamResponse close(String userId, String id) {
        TeamRequirement t = require(id);
        assertLeader(t, userId);
        t.status = TeamStatus.CLOSED;
        return toResponse(List.of(teams.save(t)), userId).get(0);
    }

    public TeamResponse get(String viewerId, String id) {
        return toResponse(List.of(require(id)), viewerId).get(0);
    }

    public PageResponse<TeamResponse> list(String viewerId, String q, String skill, String status, boolean mine,
                                           int page, int size) {
        List<Criteria> filters = new ArrayList<>();
        if (mine) {
            filters.add(Criteria.where("memberIds").is(new org.bson.types.ObjectId(viewerId)));
        } else if (status == null || status.isBlank()) {
            filters.add(Criteria.where("status").is(TeamStatus.OPEN));
        } else if (!"ALL".equalsIgnoreCase(status)) {
            filters.add(Criteria.where("status").is(TeamStatus.valueOf(status.toUpperCase())));
        }
        if (skill != null && !skill.isBlank()) {
            filters.add(Criteria.where("requiredSkills").in(Queries.exactAll(Queries.splitCsv(skill))));
        }
        if (q != null && !q.isBlank()) {
            Pattern p = Queries.contains(q);
            filters.add(new Criteria().orOperator(Criteria.where("projectName").regex(p),
                    Criteria.where("description").regex(p), Criteria.where("eventName").regex(p),
                    Criteria.where("roles.title").regex(p), Criteria.where("requiredSkills").regex(p)));
        }
        Query query = filters.isEmpty() ? new Query() : new Query(new Criteria().andOperator(filters.toArray(new Criteria[0])));
        long total = mongo.count(query, TeamRequirement.class);
        Pageable pageable = PageRequest.of(Math.max(page, 0), Queries.clampSize(size), Sort.by(Sort.Direction.DESC, "createdAt"));
        List<TeamRequirement> found = mongo.find(query.with(pageable), TeamRequirement.class);
        return PageResponse.of(toResponse(found, viewerId), pageable.getPageNumber(), pageable.getPageSize(), total);
    }

    // ---------- applications ----------

    public TeamApplicationResponse apply(String userId, String teamId, TeamApplyRequest req) {
        TeamRequirement t = require(teamId);
        if (t.status != TeamStatus.OPEN) {
            throw ApiException.badRequest("This team is no longer accepting applications");
        }
        if (t.memberIds.contains(userId)) {
            throw ApiException.badRequest("You are already part of this team");
        }
        RoleSlot role = t.roles.stream().filter(r -> r.title.equalsIgnoreCase(req.roleTitle())).findFirst()
                .orElseThrow(() -> ApiException.badRequest("Choose one of the listed roles"));
        if (role.filled >= role.count) {
            throw ApiException.badRequest("That role has already been filled");
        }
        TeamApplication a = applications.findByTeamIdAndApplicantId(teamId, userId).orElse(null);
        if (a != null && a.status != ApplicationStatus.WITHDRAWN) {
            throw ApiException.conflict("You already applied to this team");
        }
        if (a == null) {
            a = new TeamApplication();
            a.teamId = teamId;
            a.applicantId = userId;
        }
        a.roleTitle = role.title;
        a.message = TextUtil.clean(req.message());
        a.status = ApplicationStatus.PENDING;
        a = applications.save(a);
        notifications.notify(t.leaderId, NotificationType.TEAM_APPLICATION, "New team application",
                mapper.card(userId).fullName() + " applied as " + role.title + " for " + t.projectName, "/teams");
        return toApplication(List.of(a), Map.of(t.id, t)).get(0);
    }

    public TeamApplicationResponse withdraw(String userId, String applicationId) {
        TeamApplication a = applications.findById(applicationId).orElseThrow(() -> ApiException.notFound("Application not found"));
        if (!a.applicantId.equals(userId)) {
            throw ApiException.forbidden("This is not your application");
        }
        if (a.status != ApplicationStatus.PENDING) {
            throw ApiException.conflict("Only pending applications can be withdrawn");
        }
        a.status = ApplicationStatus.WITHDRAWN;
        return toApplication(List.of(applications.save(a)), Map.of(a.teamId, require(a.teamId))).get(0);
    }

    public List<TeamApplicationResponse> forTeam(String leaderId, String teamId) {
        TeamRequirement t = require(teamId);
        assertLeader(t, leaderId);
        return toApplication(applications.findByTeamIdOrderByCreatedAtDesc(teamId), Map.of(t.id, t));
    }

    public List<TeamApplicationResponse> mine(String userId) {
        List<TeamApplication> list = applications.findByApplicantIdOrderByCreatedAtDesc(userId);
        Map<String, TeamRequirement> byId = new HashMap<>();
        teams.findAllById(list.stream().map(a -> a.teamId).distinct().toList()).forEach(t -> byId.put(t.id, t));
        return toApplication(list, byId);
    }

    public TeamApplicationResponse decide(String leaderId, String applicationId, boolean accept) {
        TeamApplication a = applications.findById(applicationId).orElseThrow(() -> ApiException.notFound("Application not found"));
        TeamRequirement t = require(a.teamId);
        assertLeader(t, leaderId);
        if (a.status != ApplicationStatus.PENDING) {
            throw ApiException.conflict("This application has already been answered");
        }
        if (accept) {
            RoleSlot role = t.roles.stream().filter(r -> r.title.equalsIgnoreCase(a.roleTitle)).findFirst()
                    .orElseThrow(() -> ApiException.badRequest("That role no longer exists"));
            if (role.filled >= role.count) {
                throw ApiException.badRequest("That role has already been filled");
            }
            role.filled++;
            if (!t.memberIds.contains(a.applicantId)) {
                t.memberIds.add(a.applicantId);
            }
            refreshStatus(t);
            teams.save(t);
            a.status = ApplicationStatus.ACCEPTED;
        } else {
            a.status = ApplicationStatus.REJECTED;
        }
        applications.save(a);
        notifications.notify(a.applicantId, NotificationType.TEAM_APPLICATION_UPDATE,
                accept ? "You joined a team" : "Application declined",
                accept ? "You are now part of " + t.projectName + " as " + a.roleTitle
                        : "Your application to " + t.projectName + " was not accepted", "/teams");
        return toApplication(List.of(a), Map.of(t.id, t)).get(0);
    }

    // ---------- helpers ----------

    public TeamRequirement require(String id) {
        return teams.findById(id).orElseThrow(() -> ApiException.notFound("Team not found"));
    }

    private void assertLeader(TeamRequirement t, String userId) {
        if (!t.leaderId.equals(userId)) {
            throw ApiException.forbidden("Only the team leader can do that");
        }
    }

    private void applyRequest(TeamRequirement t, TeamRequest req) {
        t.projectName = TextUtil.clean(req.projectName());
        t.description = TextUtil.clean(req.description());
        t.eventName = TextUtil.clean(req.eventName());
        t.deadline = req.deadline();
        t.roles = new ArrayList<>();
        LinkedHashSet<String> seen = new LinkedHashSet<>();
        for (RoleDto dto : req.roles()) {
            String title = TextUtil.clean(dto.title());
            if (!seen.add(title.toLowerCase())) {
                throw ApiException.badRequest("Each role can only be listed once");
            }
            RoleSlot slot = new RoleSlot();
            slot.title = title;
            slot.skills = TextUtil.cleanList(dto.skills());
            slot.count = dto.count();
            t.roles.add(slot);
        }
        LinkedHashSet<String> skills = new LinkedHashSet<>(TextUtil.cleanList(req.requiredSkills()));
        t.roles.forEach(r -> skills.addAll(r.skills));
        t.requiredSkills = new ArrayList<>(skills);
        t.teamSize = t.roles.stream().mapToInt(r -> r.count).sum() + 1;
    }

    private void refreshStatus(TeamRequirement t) {
        if (t.status == TeamStatus.CLOSED) {
            return;
        }
        boolean full = t.roles.stream().allMatch(r -> r.filled >= r.count);
        t.status = full ? TeamStatus.FULL : TeamStatus.OPEN;
    }

    private List<TeamResponse> toResponse(List<TeamRequirement> list, String viewerId) {
        List<String> people = new ArrayList<>();
        list.forEach(t -> {
            people.add(t.leaderId);
            people.addAll(t.memberIds);
        });
        Map<String, StudentCard> cards = mapper.cards(people);
        Map<String, ApplicationStatus> mine = new HashMap<>();
        applications.findByApplicantIdOrderByCreatedAtDesc(viewerId).forEach(a -> mine.put(a.teamId, a.status));
        List<TeamResponse> out = new ArrayList<>();
        for (TeamRequirement t : list) {
            long pending = t.leaderId.equals(viewerId)
                    ? applications.findByTeamIdOrderByCreatedAtDesc(t.id).stream().filter(a -> a.status == ApplicationStatus.PENDING).count() : 0;
            out.add(new TeamResponse(t.id, t.projectName, t.description, t.eventName,
                    t.roles.stream().map(r -> new RoleDto(r.title, r.skills, r.count, r.filled)).toList(),
                    t.requiredSkills, t.teamSize, t.deadline, cards.get(t.leaderId),
                    t.memberIds.stream().map(cards::get).toList(), t.status, mine.get(t.id), pending, t.createdAt));
        }
        return out;
    }

    private List<TeamApplicationResponse> toApplication(List<TeamApplication> list, Map<String, TeamRequirement> teamsById) {
        Map<String, StudentCard> cards = mapper.cards(list.stream().map(a -> a.applicantId).toList());
        return list.stream().map(a -> new TeamApplicationResponse(a.id, a.teamId,
                teamsById.containsKey(a.teamId) ? teamsById.get(a.teamId).projectName : null,
                cards.get(a.applicantId), a.roleTitle, a.message, a.status, a.createdAt)).toList();
    }
}
