package com.campusconnect.service;

import com.campusconnect.dto.CollaborationDtos.CollaborationResponse;
import com.campusconnect.dto.HelpRequestDtos.CollabRequestResponse;
import com.campusconnect.dto.MiscDtos.DashboardResponse;
import com.campusconnect.dto.MiscDtos.NotificationPage;
import com.campusconnect.dto.MiscDtos.PublicStats;
import com.campusconnect.enums.CollaborationStatus;
import com.campusconnect.enums.HelpRequestStatus;
import com.campusconnect.enums.RequestStatus;
import com.campusconnect.enums.Role;
import com.campusconnect.model.StudentProfile;
import com.campusconnect.repository.CollaborationRepository;
import com.campusconnect.repository.HelpRequestRepository;
import com.campusconnect.repository.StudentProfileRepository;
import com.campusconnect.repository.UserRepository;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class DashboardService {

    private final StudentProfileRepository profiles;
    private final RecommendationService recommendations;
    private final HelpRequestService helpRequests;
    private final CollaborationService collaborations;
    private final CollaborationRequestService requests;
    private final TaskService tasks;
    private final NotificationService notifications;
    private final UserRepository users;
    private final HelpRequestRepository helpRequestRepository;
    private final CollaborationRepository collaborationRepository;

    public DashboardService(StudentProfileRepository profiles, RecommendationService recommendations,
                            HelpRequestService helpRequests, CollaborationService collaborations,
                            CollaborationRequestService requests, TaskService tasks, NotificationService notifications,
                            UserRepository users, HelpRequestRepository helpRequestRepository,
                            CollaborationRepository collaborationRepository) {
        this.profiles = profiles;
        this.recommendations = recommendations;
        this.helpRequests = helpRequests;
        this.collaborations = collaborations;
        this.requests = requests;
        this.tasks = tasks;
        this.notifications = notifications;
        this.users = users;
        this.helpRequestRepository = helpRequestRepository;
        this.collaborationRepository = collaborationRepository;
    }

    public DashboardResponse build(String userId) {
        StudentProfile me = profiles.findByUserId(userId).orElse(null);
        List<CollaborationResponse> mine = collaborations.listMine(userId);
        List<CollaborationResponse> active = mine.stream().filter(c -> c.status() == CollaborationStatus.ACTIVE).limit(4).toList();
        List<CollabRequestResponse> pending = requests.received(userId, RequestStatus.PENDING);
        NotificationPage latest = notifications.list(userId, false, 0, 5);

        Map<String, Long> stats = new LinkedHashMap<>();
        stats.put("activeCollaborations", mine.stream().filter(c -> c.status() == CollaborationStatus.ACTIVE).count());
        stats.put("completedCollaborations", mine.stream().filter(c -> c.status() == CollaborationStatus.COMPLETED).count());
        stats.put("pendingRequests", (long) pending.size());
        stats.put("myOpenRequests", helpRequestRepository.findByOwnerIdOrderByCreatedAtDesc(userId).stream()
                .filter(h -> h.status != HelpRequestStatus.CLOSED).count());

        return new DashboardResponse(me == null ? 0 : ProfileService.completion(me),
                recommendations.forStudent(userId, 4),
                helpRequests.list(userId, null, null, null, null, false, false, "newest", 0, 5).items(),
                active, pending.stream().limit(4).toList(), tasks.upcomingFor(userId, 5), latest.items(),
                latest.unreadCount(), stats);
    }

    /** Real counts for the landing page. */
    public PublicStats publicStats() {
        return new PublicStats(users.countByRole(Role.STUDENT), helpRequestRepository.count(),
                collaborationRepository.count(), profiles.countByMentorTrue());
    }
}
