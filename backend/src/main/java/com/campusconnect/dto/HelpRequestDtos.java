package com.campusconnect.dto;

import com.campusconnect.dto.ProfileDtos.StudentCard;
import com.campusconnect.enums.AssistanceType;
import com.campusconnect.enums.CollaborationType;
import com.campusconnect.enums.Difficulty;
import com.campusconnect.enums.HelpRequestStatus;
import com.campusconnect.enums.RequestStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class HelpRequestDtos {
    private HelpRequestDtos() {
    }

    public record HelpRequestRequest(
            @NotBlank @Size(min = 5, max = 150) String title,
            @NotBlank @Size(min = 20, max = 5000, message = "Describe the problem in at least 20 characters") String description,
            @NotBlank @Size(max = 80) String category,
            @NotNull @Size(min = 1, max = 15, message = "Add 1 to 15 required skills") List<String> requiredSkills,
            @NotNull Difficulty difficulty,
            @NotNull AssistanceType assistanceType,
            @Size(max = 3000) String projectDescription,
            LocalDate expectedCompletionDate,
            List<String> links,
            List<String> attachments,
            @NotNull CollaborationType collaborationType,
            @Min(1) @Max(10) int collaboratorsNeeded) {
    }

    public record HelpRequestResponse(String id, String title, String description, String category,
                                      List<String> requiredSkills, Difficulty difficulty,
                                      AssistanceType assistanceType, String projectDescription,
                                      LocalDate expectedCompletionDate, List<String> links, List<String> attachments,
                                      CollaborationType collaborationType, int collaboratorsNeeded,
                                      HelpRequestStatus status, String collaborationId, Instant createdAt,
                                      StudentCard owner, boolean saved, RequestStatus myRequestStatus,
                                      Integer relevance, long pendingOffers) {
    }

    public record CollabRequestCreate(
            @NotBlank String receiverId,
            String helpRequestId,
            @Size(max = 120) String projectTitle,
            @NotBlank @Size(min = 10, max = 1000, message = "Explain how you can help in at least 10 characters") String message,
            List<String> skills) {
    }

    public record HelpRequestRef(String id, String title, String category) {
    }

    public record CollabRequestResponse(String id, StudentCard sender, StudentCard receiver, HelpRequestRef helpRequest,
                                        String direction, String message, List<String> skills, RequestStatus status,
                                        String collaborationId, Instant createdAt, Instant updatedAt) {
    }
}
