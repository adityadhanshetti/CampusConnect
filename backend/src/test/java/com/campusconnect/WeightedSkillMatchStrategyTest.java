package com.campusconnect;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.campusconnect.dto.ProfileDtos.RecommendationDto;
import com.campusconnect.enums.AvailabilityStatus;
import com.campusconnect.enums.Difficulty;
import com.campusconnect.enums.ExperienceLevel;
import com.campusconnect.model.StudentProfile;
import com.campusconnect.service.RecommendationStrategy.Context;
import com.campusconnect.service.impl.WeightedSkillMatchStrategy;
import java.util.List;
import org.junit.jupiter.api.Test;

class WeightedSkillMatchStrategyTest {

    private final WeightedSkillMatchStrategy strategy = new WeightedSkillMatchStrategy();

    private StudentProfile profile(String id, List<String> skills, ExperienceLevel level, AvailabilityStatus availability) {
        StudentProfile p = new StudentProfile();
        p.userId = id;
        p.fullName = id;
        p.department = "Computer Science";
        p.skills = skills;
        p.experienceLevel = level;
        p.availability = availability;
        return p;
    }

    private Context reactSpringContext() {
        return new Context("owner", List.of("React.js", "Java", "Spring Boot", "MongoDB"), "Web Development",
                List.of("Web Development"), "Computer Science", Difficulty.INTERMEDIATE);
    }

    @Test
    void ranksTheStudentWhoKnowsMoreRequiredSkillsFirst() {
        StudentProfile full = profile("full", List.of("react", "Java", "spring-boot", "MongoDB"), ExperienceLevel.ADVANCED, AvailabilityStatus.AVAILABLE);
        StudentProfile partial = profile("partial", List.of("React", "Java"), ExperienceLevel.ADVANCED, AvailabilityStatus.AVAILABLE);
        List<RecommendationDto> ranked = strategy.rank(reactSpringContext(), List.of(partial, full), 10);

        assertEquals("full", ranked.get(0).student().id());
        assertEquals("partial", ranked.get(1).student().id());
        assertTrue(ranked.get(0).score() > ranked.get(1).score());
        assertEquals(4, ranked.get(0).matchingSkills().size());
        assertEquals(2, ranked.get(1).matchingSkills().size());
    }

    @Test
    void treatsSkillSpellingVariantsAsTheSameSkill() {
        assertEquals(WeightedSkillMatchStrategy.normalize("React.js"), WeightedSkillMatchStrategy.normalize("react"));
        assertEquals(WeightedSkillMatchStrategy.normalize("Spring Boot"), WeightedSkillMatchStrategy.normalize("spring-boot"));
        assertFalse(WeightedSkillMatchStrategy.normalize("Java").equals(WeightedSkillMatchStrategy.normalize("JavaScript")));
    }

    @Test
    void dropsStudentsWithNoMatchingSkillUnavailableStudentsAndTheRequesterThemselves() {
        StudentProfile none = profile("none", List.of("Photoshop"), ExperienceLevel.ADVANCED, AvailabilityStatus.AVAILABLE);
        StudentProfile away = profile("away", List.of("React", "Java"), ExperienceLevel.ADVANCED, AvailabilityStatus.UNAVAILABLE);
        StudentProfile owner = profile("owner", List.of("React", "Java"), ExperienceLevel.ADVANCED, AvailabilityStatus.AVAILABLE);
        assertTrue(strategy.rank(reactSpringContext(), List.of(none, away, owner), 10).isEmpty());
    }

    @Test
    void scoreIsDerivedFromRealCriteriaAndStaysInRange() {
        StudentProfile perfect = profile("perfect", List.of("React", "Java", "Spring Boot", "MongoDB"), ExperienceLevel.ADVANCED, AvailabilityStatus.AVAILABLE);
        perfect.interests = List.of("Web Development");
        perfect.completedCollaborations = 5;
        StudentProfile busy = profile("busy", List.of("React", "Java", "Spring Boot", "MongoDB"), ExperienceLevel.BEGINNER, AvailabilityStatus.BUSY);

        RecommendationDto top = strategy.rank(reactSpringContext(), List.of(perfect), 1).get(0);
        RecommendationDto lower = strategy.rank(reactSpringContext(), List.of(busy), 1).get(0);

        assertEquals(100, top.score());
        assertTrue(lower.score() < top.score());
        assertTrue(lower.score() > 0 && lower.score() <= 100);
        // the breakdown explains the percentage, so it must add up to it (within rounding)
        int sum = top.breakdown().values().stream().mapToInt(Integer::intValue).sum();
        assertTrue(Math.abs(sum - top.score()) <= 2);
    }

    @Test
    void withoutRequiredSkillsAStudentNeedsACommonInterestToBeRecommended() {
        Context ctx = new Context("me", List.of(), null, List.of("Machine Learning"), "Computer Science", null);
        StudentProfile shared = profile("shared", List.of("Python"), ExperienceLevel.INTERMEDIATE, AvailabilityStatus.AVAILABLE);
        shared.interests = List.of("Machine Learning");
        StudentProfile unrelated = profile("unrelated", List.of("Python"), ExperienceLevel.INTERMEDIATE, AvailabilityStatus.AVAILABLE);
        List<RecommendationDto> ranked = strategy.rank(ctx, List.of(shared, unrelated), 10);
        assertEquals(1, ranked.size());
        assertEquals("shared", ranked.get(0).student().id());
        assertEquals(List.of("Machine Learning"), ranked.get(0).commonInterests());
    }
}
