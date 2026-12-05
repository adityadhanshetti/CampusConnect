package com.campusconnect.service;

import com.campusconnect.dto.ProfileDtos.*;
import com.campusconnect.enums.AvailabilityStatus;
import com.campusconnect.enums.CollaborationStatus;
import com.campusconnect.enums.ExperienceLevel;
import com.campusconnect.exception.ApiException;
import com.campusconnect.mapper.DtoMapper;
import com.campusconnect.model.Collaboration;
import com.campusconnect.model.ProjectEntry;
import com.campusconnect.model.StudentProfile;
import com.campusconnect.model.User;
import com.campusconnect.repository.CollaborationRepository;
import com.campusconnect.repository.StudentProfileRepository;
import com.campusconnect.repository.UserRepository;
import com.campusconnect.util.PageResponse;
import com.campusconnect.util.Queries;
import com.campusconnect.util.TextUtil;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

@Service
public class ProfileService {

    private final StudentProfileRepository profiles;
    private final UserRepository users;
    private final CollaborationRepository collaborations;
    private final DtoMapper mapper;
    private final MongoTemplate mongo;

    public ProfileService(StudentProfileRepository profiles, UserRepository users,
                          CollaborationRepository collaborations, DtoMapper mapper, MongoTemplate mongo) {
        this.profiles = profiles;
        this.users = users;
        this.collaborations = collaborations;
        this.mapper = mapper;
        this.mongo = mongo;
    }

    public StudentProfile requireProfile(String userId) {
        return profiles.findByUserId(userId).orElseThrow(() -> ApiException.notFound("Student profile not found"));
    }

    public StudentProfileResponse getMine(String userId) {
        return toResponse(requireProfile(userId), true);
    }

    public StudentProfileResponse getPublic(String userId) {
        StudentProfile p = requireProfile(userId);
        if (p.hidden) {
            throw ApiException.notFound("Student profile not found");
        }
        return toResponse(p, false);
    }

    public StudentProfileResponse update(String userId, ProfileUpdateRequest req) {
        StudentProfile p = requireProfile(userId);
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("Account not found"));

        if (req.fullName() != null && !req.fullName().isBlank()) {
            user.fullName = TextUtil.clean(req.fullName());
        }
        String college = req.college() != null && !req.college().isBlank() ? TextUtil.clean(req.college()) : user.college;
        String roll = req.rollNumber() != null && !req.rollNumber().isBlank() ? TextUtil.clean(req.rollNumber()) : user.rollNumber;
        boolean identityChanged = !java.util.Objects.equals(college, user.college) || !java.util.Objects.equals(roll, user.rollNumber);
        if (identityChanged && college != null && roll != null
                && users.existsByCollegeIgnoreCaseAndRollNumberIgnoreCase(college, roll)) {
            throw ApiException.conflict("This roll number is already registered for that college");
        }
        user.college = college;
        user.rollNumber = roll;
        if (req.department() != null && !req.department().isBlank()) {
            user.department = TextUtil.clean(req.department());
        }
        if (req.academicYear() != null && !req.academicYear().isBlank()) {
            user.academicYear = TextUtil.clean(req.academicYear());
        }
        users.save(user);
        AccountService.syncProfile(p, user);

        if (req.photoUrl() != null) {
            p.photoUrl = TextUtil.safeUrl(req.photoUrl());
        }
        if (req.bio() != null) {
            p.bio = TextUtil.clean(req.bio());
        }
        if (req.skills() != null) {
            p.skills = limit(TextUtil.cleanList(req.skills()), 40);
        }
        if (req.interests() != null) {
            p.interests = limit(TextUtil.cleanList(req.interests()), 30);
        }
        if (req.technologies() != null) {
            p.technologies = limit(TextUtil.cleanList(req.technologies()), 40);
        }
        if (req.experienceLevel() != null) {
            p.experienceLevel = req.experienceLevel();
        }
        if (req.availability() != null) {
            p.availability = req.availability();
        }
        if (req.github() != null) {
            p.github = TextUtil.safeUrl(req.github());
        }
        if (req.linkedin() != null) {
            p.linkedin = TextUtil.safeUrl(req.linkedin());
        }
        if (req.portfolio() != null) {
            p.portfolio = TextUtil.safeUrl(req.portfolio());
        }
        if (req.projects() != null) {
            p.projects = new ArrayList<>();
            for (ProjectDto dto : req.projects()) {
                ProjectEntry e = new ProjectEntry();
                e.title = TextUtil.clean(dto.title());
                e.description = TextUtil.clean(dto.description());
                e.url = TextUtil.safeUrl(dto.url());
                e.technologies = TextUtil.cleanList(dto.technologies());
                p.projects.add(e);
                if (p.projects.size() >= 20) {
                    break;
                }
            }
        }
        if (req.achievements() != null) {
            p.achievements = limit(TextUtil.cleanList(req.achievements()), 20);
        }
        profiles.save(p);
        return toResponse(p, true);
    }

    public PageResponse<StudentCard> search(String viewerId, String q, String skills, String department, String college,
                                            ExperienceLevel level, AvailabilityStatus availability, boolean mentorOnly,
                                            int page, int size) {
        List<Criteria> filters = new ArrayList<>();
        filters.add(Criteria.where("hidden").ne(true));
        filters.add(Criteria.where("userId").ne(new org.bson.types.ObjectId(viewerId)));
        if (q != null && !q.isBlank()) {
            Pattern p = Queries.contains(q);
            filters.add(new Criteria().orOperator(Criteria.where("fullName").regex(p), Criteria.where("bio").regex(p),
                    Criteria.where("skills").regex(p), Criteria.where("interests").regex(p),
                    Criteria.where("technologies").regex(p)));
        }
        List<Pattern> skillPatterns = Queries.exactAll(Queries.splitCsv(skills));
        if (!skillPatterns.isEmpty()) {
            filters.add(new Criteria().orOperator(Criteria.where("skills").in(skillPatterns),
                    Criteria.where("technologies").in(skillPatterns)));
        }
        if (department != null && !department.isBlank()) {
            filters.add(Criteria.where("department").regex(Queries.exact(department)));
        }
        if (college != null && !college.isBlank()) {
            filters.add(Criteria.where("college").regex(Queries.exact(college)));
        }
        if (level != null) {
            filters.add(Criteria.where("experienceLevel").is(level));
        }
        if (availability != null) {
            filters.add(Criteria.where("availability").is(availability));
        }
        if (mentorOnly) {
            filters.add(Criteria.where("mentor").is(true));
        }
        Query query = new Query(new Criteria().andOperator(filters.toArray(new Criteria[0])));
        long total = mongo.count(query, StudentProfile.class);
        Pageable pageable = PageRequest.of(Math.max(page, 0), Queries.clampSize(size),
                Sort.by(Sort.Direction.DESC, "avgRating").and(Sort.by(Sort.Direction.DESC, "completedCollaborations")));
        List<StudentProfile> found = mongo.find(query.with(pageable), StudentProfile.class);
        return PageResponse.of(found.stream().map(mapper::card).toList(), pageable.getPageNumber(), pageable.getPageSize(), total);
    }

    /** 0 to 100, based on how much of the profile is filled in. */
    public static int completion(StudentProfile p) {
        int score = 0;
        if (p.photoUrl != null && !p.photoUrl.isBlank()) score += 10;
        if (p.bio != null && p.bio.length() >= 20) score += 15;
        if (p.skills.size() >= 3) score += 20; else if (!p.skills.isEmpty()) score += 10;
        if (!p.interests.isEmpty()) score += 10;
        if (!p.technologies.isEmpty()) score += 10;
        if (notBlank(p.github) || notBlank(p.linkedin) || notBlank(p.portfolio)) score += 15;
        if (!p.projects.isEmpty()) score += 10;
        if (!p.achievements.isEmpty()) score += 10;
        return score;
    }

    private StudentProfileResponse toResponse(StudentProfile p, boolean self) {
        List<Collaboration> done = collaborations.findByMemberIdsOrderByUpdatedAtDesc(p.userId).stream()
                .filter(c -> c.status == CollaborationStatus.COMPLETED).toList();
        List<HistoryItem> history = done.stream()
                .map(c -> new HistoryItem(c.id, c.title, c.completedAt, c.memberIds.size())).toList();
        String email = self ? users.findById(p.userId).map(u -> u.email).orElse(null) : null;
        return new StudentProfileResponse(mapper.card(p), p.technologies, p.github, p.linkedin, p.portfolio,
                p.projects.stream().map(mapper::project).toList(), p.achievements, p.mentorSkills, p.mentorBio,
                completion(p), history, email);
    }

    private static List<String> limit(List<String> list, int max) {
        return list.size() > max ? new ArrayList<>(list.subList(0, max)) : list;
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}
