package com.campusconnect.dto;

import com.campusconnect.dto.ProfileDtos.StudentCard;
import com.campusconnect.enums.ApplicationStatus;
import com.campusconnect.enums.MentorshipStatus;
import com.campusconnect.enums.TeamStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class CommunityDtos {
    private CommunityDtos() {
    }

    // ---- Discussions ----
    public record DiscussionRequest(@NotBlank @Size(min = 5, max = 150) String title,
                                    @NotBlank @Size(min = 10, max = 5000) String content,
                                    @NotBlank @Size(max = 80) String category,
                                    List<String> tags, List<String> resourceLinks) {
    }

    public record DiscussionResponse(String id, String title, String content, String category, List<String> tags,
                                     List<String> resourceLinks, int likeCount, int commentCount, boolean liked,
                                     StudentCard author, Instant createdAt) {
    }

    public record CommentRequest(@NotBlank @Size(max = 2000) String content, String parentId) {
    }

    public record CommentResponse(String id, String discussionId, String parentId, String content,
                                  StudentCard author, Instant createdAt) {
    }

    // ---- Teams ----
    public record RoleDto(@NotBlank @Size(max = 80) String title, List<String> skills, @Min(1) @Max(10) int count,
                          int filled) {
    }

    public record TeamRequest(@NotBlank @Size(min = 3, max = 120) String projectName,
                              @NotBlank @Size(min = 10, max = 3000) String description,
                              @Size(max = 120) String eventName,
                              @NotNull @Size(min = 1, max = 10) @Valid List<RoleDto> roles,
                              List<String> requiredSkills, LocalDate deadline) {
    }

    public record TeamResponse(String id, String projectName, String description, String eventName,
                               List<RoleDto> roles, List<String> requiredSkills, int teamSize, LocalDate deadline,
                               StudentCard leader, List<StudentCard> members, TeamStatus status,
                               ApplicationStatus myApplicationStatus, long pendingApplications, Instant createdAt) {
    }

    public record TeamApplyRequest(@NotBlank String roleTitle, @NotBlank @Size(min = 10, max = 1000) String message) {
    }

    public record TeamApplicationResponse(String id, String teamId, String projectName, StudentCard applicant,
                                          String roleTitle, String message, ApplicationStatus status,
                                          Instant createdAt) {
    }

    // ---- Mentorship ----
    public record MentorSettingsRequest(boolean enabled, List<String> mentorSkills,
                                        @Size(max = 600) String mentorBio) {
    }

    public record MentorshipCreateRequest(@NotBlank String mentorId, @NotBlank @Size(max = 150) String topic,
                                          @NotBlank @Size(min = 10, max = 1000) String message) {
    }

    public record DecisionRequest(@Size(max = 500) String note) {
    }

    public record MentorshipFeedbackRequest(@Min(1) @Max(5) int rating, @Size(max = 1000) String review) {
    }

    public record MentorshipResponse(String id, StudentCard mentee, StudentCard mentor, String topic, String message,
                                     MentorshipStatus status, String responseNote, Integer rating, String review,
                                     Instant createdAt) {
    }
}
