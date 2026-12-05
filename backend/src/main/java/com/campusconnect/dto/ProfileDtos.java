package com.campusconnect.dto;

import com.campusconnect.enums.AvailabilityStatus;
import com.campusconnect.enums.ExperienceLevel;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class ProfileDtos {
    private ProfileDtos() {
    }

    /** Compact public view of a student, used wherever a person appears in a list or card. */
    public record StudentCard(String id, String fullName, String college, String department, String academicYear,
                              String photoUrl, String bio, List<String> skills, List<String> interests,
                              ExperienceLevel experienceLevel, AvailabilityStatus availability, double avgRating,
                              int ratingCount, int completedCollaborations, List<String> badges, boolean mentor) {
    }

    public record ProjectDto(@NotBlank @Size(max = 120) String title, @Size(max = 1000) String description,
                             @Size(max = 300) String url, List<String> technologies) {
    }

    public record ProfileUpdateRequest(
            @Size(min = 2, max = 100) String fullName,
            @Size(max = 150) String college,
            @Size(max = 100) String department,
            @Size(max = 30) String academicYear,
            @Size(max = 40) String rollNumber,
            @Size(max = 300) String photoUrl,
            @Size(max = 600) String bio,
            List<String> skills,
            List<String> interests,
            List<String> technologies,
            ExperienceLevel experienceLevel,
            AvailabilityStatus availability,
            @Size(max = 300) String github,
            @Size(max = 300) String linkedin,
            @Size(max = 300) String portfolio,
            @Valid List<ProjectDto> projects,
            List<String> achievements) {
    }

    public record HistoryItem(String collaborationId, String title, Instant completedAt, int memberCount) {
    }

    public record StudentProfileResponse(StudentCard card, List<String> technologies, String github, String linkedin,
                                         String portfolio, List<ProjectDto> projects, List<String> achievements,
                                         List<String> mentorSkills, String mentorBio, int profileCompletion,
                                         List<HistoryItem> history, String email) {
    }

    public record RecommendationDto(StudentCard student, int score, List<String> matchingSkills,
                                    List<String> commonInterests, Map<String, Integer> breakdown,
                                    String experienceNote) {
    }
}
