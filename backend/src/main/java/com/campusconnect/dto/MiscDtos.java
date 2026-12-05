package com.campusconnect.dto;

import com.campusconnect.dto.CollaborationDtos.CollaborationResponse;
import com.campusconnect.dto.CollaborationDtos.TaskResponse;
import com.campusconnect.dto.HelpRequestDtos.CollabRequestResponse;
import com.campusconnect.dto.HelpRequestDtos.HelpRequestResponse;
import com.campusconnect.dto.ProfileDtos.RecommendationDto;
import com.campusconnect.dto.ProfileDtos.StudentCard;
import com.campusconnect.enums.AccountStatus;
import com.campusconnect.enums.NotificationType;
import com.campusconnect.enums.ReportStatus;
import com.campusconnect.enums.ReportTargetType;
import com.campusconnect.enums.Role;
import com.campusconnect.enums.SkillType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class MiscDtos {
    private MiscDtos() {
    }

    public record NotificationResponse(String id, NotificationType type, String title, String message, String link,
                                       boolean read, Instant createdAt) {
    }

    public record NotificationPage(List<NotificationResponse> items, long unreadCount, int page, int totalPages) {
    }

    public record FeedbackRequest(@NotBlank String collaborationId, @NotBlank String revieweeId,
                                  @Min(1) @Max(5) int overall, @Min(1) @Max(5) int technical,
                                  @Min(1) @Max(5) int communication, @Min(1) @Max(5) int teamwork,
                                  @Size(max = 1000) String review) {
    }

    public record FeedbackResponse(String id, String collaborationId, String collaborationTitle, StudentCard reviewer,
                                   String revieweeId,
                                   int overall, int technical, int communication, int teamwork, String review,
                                   Instant createdAt) {
    }

    public record ReputationResponse(double avgRating, int ratingCount, int completedCollaborations,
                                     double avgTechnical, double avgCommunication, double avgTeamwork,
                                     List<String> badges, List<String> skillsDemonstrated,
                                     List<FeedbackResponse> reviews) {
    }

    public record SkillResponse(String id, String name, SkillType type, boolean active) {
    }

    public record SkillRequest(@NotBlank @Size(min = 2, max = 60) String name, @NotNull SkillType type) {
    }

    public record ReportRequest(@NotNull ReportTargetType targetType, @NotBlank String targetId,
                                @NotBlank @Size(max = 100) String reason, @Size(max = 1000) String details) {
    }

    public record ReportResponse(String id, StudentCard reporter, ReportTargetType targetType, String targetId,
                                 String targetPreview, String reason, String details, ReportStatus status,
                                 String resolutionNote, Instant createdAt) {
    }

    public record ReportResolveRequest(@NotNull ReportStatus status, boolean removeContent,
                                       @Size(max = 500) String note) {
    }

    public record AdminStudentRow(String id, String fullName, String email, String college, String department,
                                  String academicYear, Role role, AccountStatus status, boolean emailVerified,
                                  Instant createdAt, Instant lastLoginAt) {
    }

    public record AdminDashboard(Map<String, Long> totals, List<Map<String, Object>> topCategories,
                                 List<Map<String, Object>> signupsByDay) {
    }

    public record PublicStats(long students, long helpRequests, long collaborations, long mentors) {
    }

    public record DashboardResponse(int profileCompletion, List<RecommendationDto> recommended,
                                    List<HelpRequestResponse> recentHelpRequests,
                                    List<CollaborationResponse> activeCollaborations,
                                    List<CollabRequestResponse> pendingRequests, List<TaskResponse> upcomingTasks,
                                    List<NotificationResponse> notifications, long unreadNotifications,
                                    Map<String, Long> stats) {
    }

    public record FileResponse(String url, String name, long size) {
    }
}
