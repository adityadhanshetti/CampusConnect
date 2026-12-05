package com.campusconnect.mapper;

import com.campusconnect.dto.ProfileDtos.ProjectDto;
import com.campusconnect.dto.ProfileDtos.StudentCard;
import com.campusconnect.model.ProjectEntry;
import com.campusconnect.model.StudentProfile;
import com.campusconnect.model.User;
import com.campusconnect.repository.StudentProfileRepository;
import com.campusconnect.repository.UserRepository;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Converts documents to DTOs. People are loaded in one batch so lists do not trigger one query per row. */
@Component
public class DtoMapper {

    private final StudentProfileRepository profiles;
    private final UserRepository users;

    public DtoMapper(StudentProfileRepository profiles, UserRepository users) {
        this.profiles = profiles;
        this.users = users;
    }

    public StudentCard card(StudentProfile p) {
        return new StudentCard(p.userId, p.fullName, p.college, p.department, p.academicYear, p.photoUrl, p.bio,
                p.skills, p.interests, p.experienceLevel, p.availability, round1(p.avgRating), p.ratingCount,
                p.completedCollaborations, p.badges, p.mentor);
    }

    public StudentCard card(String userId) {
        return cards(List.of(userId)).get(userId);
    }

    /** Batch lookup. Unknown ids (deleted accounts) get a placeholder card so the UI never breaks. */
    public Map<String, StudentCard> cards(Collection<String> userIds) {
        LinkedHashSet<String> ids = userIds.stream().filter(java.util.Objects::nonNull)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        Map<String, StudentCard> result = new HashMap<>();
        if (ids.isEmpty()) {
            return result;
        }
        for (StudentProfile p : profiles.findByUserIdIn(ids)) {
            result.put(p.userId, card(p));
        }
        for (String id : ids) {
            if (!result.containsKey(id)) {
                User u = users.findById(id).orElse(null);
                result.put(id, new StudentCard(id, u != null ? u.fullName : "Former student", u != null ? u.college : null,
                        u != null ? u.department : null, u != null ? u.academicYear : null, null, null, List.of(),
                        List.of(), null, null, 0, 0, 0, List.of(), false));
            }
        }
        return result;
    }

    public ProjectDto project(ProjectEntry e) {
        return new ProjectDto(e.title, e.description, e.url, e.technologies);
    }

    public static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }
}
