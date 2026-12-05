package com.campusconnect.service;

import com.campusconnect.dto.ProfileDtos.RecommendationDto;
import com.campusconnect.enums.Difficulty;
import com.campusconnect.model.StudentProfile;
import java.util.List;

/**
 * Plug-in point for recommendation logic. The weighted skill matcher is the first implementation;
 * an ML based ranker can implement this interface later and be swapped in without touching controllers.
 */
public interface RecommendationStrategy {

    /** What we are trying to match students against. Any field may be empty when it does not apply. */
    record Context(String requesterId, List<String> requiredSkills, String category, List<String> interests,
                   String department, Difficulty difficulty) {
    }

    /** Scores the candidates and returns them best first (already filtered and limited). */
    List<RecommendationDto> rank(Context context, List<StudentProfile> candidates, int limit);
}
