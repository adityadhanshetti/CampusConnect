package com.campusconnect.service.impl;

import com.campusconnect.dto.ProfileDtos.RecommendationDto;
import com.campusconnect.dto.ProfileDtos.StudentCard;
import com.campusconnect.enums.AvailabilityStatus;
import com.campusconnect.enums.ExperienceLevel;
import com.campusconnect.model.StudentProfile;
import com.campusconnect.service.RecommendationStrategy;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Weighted matching. Every factor produces a fraction between 0 and 1 from real profile data.
 * The final score is the weighted average of the factors that apply to this search, so a missing
 * input (for example no required skills) never inflates or deflates the percentage.
 *
 *   skills      45  share of required skills the student knows (skills + technologies)
 *   interests   15  overlap between the interests of both students
 *   category    10  the post category appears in the student's skills or interests
 *   history     10  completed collaborations (5 or more counts as full marks)
 *   experience  10  student's level versus the difficulty of the problem
 *   department   5  same department
 *   availability 5  available now, busy, or unavailable
 */
@Component
public class WeightedSkillMatchStrategy implements RecommendationStrategy {

    static final String SKILLS = "Skills";
    static final String INTERESTS = "Interests";
    static final String CATEGORY = "Category";
    static final String HISTORY = "Track record";
    static final String EXPERIENCE = "Experience";
    static final String DEPARTMENT = "Department";
    static final String AVAILABILITY = "Availability";

    private static final Map<String, Integer> WEIGHTS = new LinkedHashMap<>();

    static {
        WEIGHTS.put(SKILLS, 45);
        WEIGHTS.put(INTERESTS, 15);
        WEIGHTS.put(CATEGORY, 10);
        WEIGHTS.put(HISTORY, 10);
        WEIGHTS.put(EXPERIENCE, 10);
        WEIGHTS.put(DEPARTMENT, 5);
        WEIGHTS.put(AVAILABILITY, 5);
    }

    @Override
    public List<RecommendationDto> rank(Context ctx, List<StudentProfile> candidates, int limit) {
        List<RecommendationDto> scored = new ArrayList<>();
        for (StudentProfile candidate : candidates) {
            if (candidate.userId.equals(ctx.requesterId()) || candidate.hidden
                    || candidate.availability == AvailabilityStatus.UNAVAILABLE) {
                continue;
            }
            RecommendationDto dto = score(ctx, candidate);
            if (dto != null) {
                scored.add(dto);
            }
        }
        scored.sort(Comparator.comparingInt(RecommendationDto::score).reversed()
                .thenComparing(r -> r.student().avgRating(), Comparator.reverseOrder()));
        return scored.size() > limit ? new ArrayList<>(scored.subList(0, limit)) : scored;
    }

    RecommendationDto score(Context ctx, StudentProfile c) {
        Map<String, Double> fractions = new LinkedHashMap<>();

        // Skills: compare against everything the student knows
        Set<String> known = new LinkedHashSet<>();
        c.skills.forEach(s -> known.add(normalize(s)));
        c.technologies.forEach(s -> known.add(normalize(s)));
        List<String> matchingSkills = new ArrayList<>();
        List<String> required = ctx.requiredSkills() == null ? List.of() : ctx.requiredSkills();
        for (String need : required) {
            if (known.contains(normalize(need))) {
                matchingSkills.add(need);
            }
        }
        if (!required.isEmpty()) {
            if (matchingSkills.isEmpty()) {
                return null; // someone who knows none of the required skills is not a recommendation
            }
            fractions.put(SKILLS, (double) matchingSkills.size() / required.size());
        }

        // Interests
        List<String> commonInterests = new ArrayList<>();
        List<String> myInterests = ctx.interests() == null ? List.of() : ctx.interests();
        if (!myInterests.isEmpty()) {
            Set<String> theirs = new LinkedHashSet<>();
            c.interests.forEach(i -> theirs.add(normalize(i)));
            for (String interest : myInterests) {
                if (theirs.contains(normalize(interest))) {
                    commonInterests.add(interest);
                }
            }
            fractions.put(INTERESTS, Math.min(1.0, (double) commonInterests.size() / Math.min(myInterests.size(), 3)));
        }

        // Category
        boolean categoryRelated = false;
        if (ctx.category() != null && !ctx.category().isBlank()) {
            String cat = normalize(ctx.category());
            boolean inInterests = c.interests.stream().anyMatch(i -> normalize(i).equals(cat));
            categoryRelated = known.contains(cat) || inInterests;
            fractions.put(CATEGORY, categoryRelated ? 1.0 : 0.0);
            if (inInterests && commonInterests.stream().noneMatch(i -> normalize(i).equals(cat))) {
                commonInterests.add(ctx.category());
            }
        }

        // Without required skills there must still be a real topical link, otherwise availability alone
        // would produce a meaningless percentage.
        if (required.isEmpty() && commonInterests.isEmpty() && !categoryRelated) {
            return null;
        }

        // Track record
        fractions.put(HISTORY, Math.min(1.0, c.completedCollaborations / 5.0));

        // Experience versus difficulty
        if (ctx.difficulty() != null) {
            int need = ctx.difficulty().ordinal();
            int have = c.experienceLevel == null ? 0 : c.experienceLevel.ordinal();
            fractions.put(EXPERIENCE, have >= need ? 1.0 : (need - have == 1 ? 0.5 : 0.2));
        }

        // Department
        if (ctx.department() != null && !ctx.department().isBlank()) {
            fractions.put(DEPARTMENT, normalize(ctx.department()).equals(normalize(c.department)) ? 1.0 : 0.0);
        }

        // Availability
        fractions.put(AVAILABILITY, switch (c.availability == null ? AvailabilityStatus.AVAILABLE : c.availability) {
            case AVAILABLE -> 1.0;
            case BUSY -> 0.4;
            case UNAVAILABLE -> 0.0;
        });

        // Weighted average over the factors that applied
        double totalWeight = 0;
        double earned = 0;
        Map<String, Integer> breakdown = new LinkedHashMap<>();
        for (Map.Entry<String, Double> e : fractions.entrySet()) {
            totalWeight += WEIGHTS.get(e.getKey());
        }
        for (Map.Entry<String, Double> e : fractions.entrySet()) {
            double points = WEIGHTS.get(e.getKey()) * e.getValue() / totalWeight * 100.0;
            earned += points;
            breakdown.put(e.getKey(), (int) Math.round(points));
        }
        int score = (int) Math.round(earned);
        if (score <= 0) {
            return null;
        }
        StudentCard card = new StudentCard(c.userId, c.fullName, c.college, c.department, c.academicYear, c.photoUrl,
                c.bio, c.skills, c.interests, c.experienceLevel, c.availability,
                Math.round(c.avgRating * 10.0) / 10.0, c.ratingCount, c.completedCollaborations, c.badges, c.mentor);
        return new RecommendationDto(card, score, matchingSkills, commonInterests, breakdown, experienceNote(c));
    }

    private static String experienceNote(StudentProfile c) {
        String level = c.experienceLevel == null ? ExperienceLevel.BEGINNER.name() : c.experienceLevel.name();
        String pretty = level.charAt(0) + level.substring(1).toLowerCase(Locale.ROOT);
        String projects = c.projects.isEmpty() ? "" : ", " + c.projects.size() + (c.projects.size() == 1 ? " project" : " projects");
        String collabs = c.completedCollaborations == 0 ? "" : ", " + c.completedCollaborations + " completed "
                + (c.completedCollaborations == 1 ? "collaboration" : "collaborations");
        return pretty + projects + collabs;
    }

    /** "React.js", "reactjs" and "React" are the same skill; "Spring Boot" equals "spring-boot". */
    public static String normalize(String s) {
        if (s == null) {
            return "";
        }
        String n = s.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9+#]", "");
        if (n.length() > 4 && n.endsWith("js")) {
            n = n.substring(0, n.length() - 2);
        }
        return n;
    }

}
