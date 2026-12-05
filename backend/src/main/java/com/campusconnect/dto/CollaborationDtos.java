package com.campusconnect.dto;

import com.campusconnect.dto.ProfileDtos.StudentCard;
import com.campusconnect.enums.CollaborationStatus;
import com.campusconnect.enums.ResourceType;
import com.campusconnect.enums.TaskStatus;
import com.campusconnect.model.Milestone;
import com.campusconnect.model.ResourceItem;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class CollaborationDtos {
    private CollaborationDtos() {
    }

    public record CollaborationResponse(String id, String title, String description, String helpRequestId,
                                        String ownerId, List<StudentCard> members, int memberLimit,
                                        List<String> requiredSkills, LocalDate startDate, LocalDate deadline,
                                        CollaborationStatus status, Instant completedAt, String repoUrl,
                                        List<Milestone> milestones, List<ResourceItem> resources, int progress,
                                        Map<String, Long> taskCounts, Instant createdAt, Instant updatedAt) {
    }

    public record CollaborationUpdateRequest(@Size(min = 3, max = 150) String title, @Size(max = 3000) String description,
                                             LocalDate deadline, @Size(max = 300) String repoUrl) {
    }

    public record MilestoneRequest(@NotBlank @Size(max = 150) String title, LocalDate dueDate) {
    }

    public record MilestoneToggleRequest(boolean completed) {
    }

    public record ResourceRequest(@NotNull ResourceType type, @NotBlank @Size(max = 150) String title,
                                  @Size(max = 300) String url, @Size(max = 1500) String note) {
    }

    public record TaskRequest(@NotBlank @Size(min = 2, max = 150) String title, @Size(max = 2000) String description,
                              String assigneeId, LocalDate deadline) {
    }

    public record TaskUpdateRequest(@Size(min = 2, max = 150) String title, @Size(max = 2000) String description,
                                    String assigneeId, TaskStatus status, LocalDate deadline) {
    }

    public record TaskResponse(String id, String collaborationId, String collaborationTitle, String title,
                               String description, StudentCard assignee, TaskStatus status, LocalDate deadline,
                               Instant completedAt, Instant createdAt) {
    }

    public record MessageRequest(@NotBlank @Size(max = 2000) String content) {
    }

    public record MessageResponse(String id, String collaborationId, String senderId, String senderName,
                                  String senderPhoto, String content, Instant createdAt) {
    }
}
