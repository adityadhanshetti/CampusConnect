package com.campusconnect.service;

import com.campusconnect.dto.CommunityDtos.*;
import com.campusconnect.dto.ProfileDtos.StudentCard;
import com.campusconnect.enums.MentorshipStatus;
import com.campusconnect.enums.NotificationType;
import com.campusconnect.exception.ApiException;
import com.campusconnect.mapper.DtoMapper;
import com.campusconnect.model.MentorshipRequest;
import com.campusconnect.model.StudentProfile;
import com.campusconnect.repository.MentorshipRequestRepository;
import com.campusconnect.repository.StudentProfileRepository;
import com.campusconnect.util.PageResponse;
import com.campusconnect.util.Queries;
import com.campusconnect.util.TextUtil;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

/** Mentorship is separate from project collaboration: its own requests, its own statuses. */
@Service
public class MentorshipService {

    private final MentorshipRequestRepository repository;
    private final StudentProfileRepository profiles;
    private final DtoMapper mapper;
    private final MongoTemplate mongo;
    private final NotificationService notifications;
    private final ReputationService reputation;

    public MentorshipService(MentorshipRequestRepository repository, StudentProfileRepository profiles,
                             DtoMapper mapper, MongoTemplate mongo, NotificationService notifications,
                             ReputationService reputation) {
        this.repository = repository;
        this.profiles = profiles;
        this.mapper = mapper;
        this.mongo = mongo;
        this.notifications = notifications;
        this.reputation = reputation;
    }

    public StudentCard updateSettings(String userId, MentorSettingsRequest req) {
        StudentProfile p = profiles.findByUserId(userId).orElseThrow(() -> ApiException.notFound("Profile not found"));
        List<String> skills = TextUtil.cleanList(req.mentorSkills());
        if (req.enabled() && skills.isEmpty()) {
            throw ApiException.badRequest("List at least one skill you can mentor in");
        }
        p.mentor = req.enabled();
        p.mentorSkills = skills;
        p.mentorBio = TextUtil.clean(req.mentorBio());
        return mapper.card(profiles.save(p));
    }

    public PageResponse<StudentCard> mentors(String viewerId, String q, String skill, int page, int size) {
        List<Criteria> filters = new ArrayList<>();
        filters.add(Criteria.where("mentor").is(true));
        filters.add(Criteria.where("hidden").ne(true));
        filters.add(Criteria.where("userId").ne(new org.bson.types.ObjectId(viewerId)));
        if (skill != null && !skill.isBlank()) {
            filters.add(Criteria.where("mentorSkills").in(Queries.exactAll(Queries.splitCsv(skill))));
        }
        if (q != null && !q.isBlank()) {
            Pattern p = Queries.contains(q);
            filters.add(new Criteria().orOperator(Criteria.where("fullName").regex(p), Criteria.where("mentorSkills").regex(p),
                    Criteria.where("mentorBio").regex(p)));
        }
        Query query = new Query(new Criteria().andOperator(filters.toArray(new Criteria[0])));
        long total = mongo.count(query, StudentProfile.class);
        Pageable pageable = PageRequest.of(Math.max(page, 0), Queries.clampSize(size), Sort.by(Sort.Direction.DESC, "avgRating"));
        List<StudentProfile> found = mongo.find(query.with(pageable), StudentProfile.class);
        return PageResponse.of(found.stream().map(mapper::card).toList(), pageable.getPageNumber(), pageable.getPageSize(), total);
    }

    public MentorshipResponse request(String menteeId, MentorshipCreateRequest req) {
        if (menteeId.equals(req.mentorId())) {
            throw ApiException.badRequest("You cannot mentor yourself");
        }
        StudentProfile mentor = profiles.findByUserId(req.mentorId()).orElseThrow(() -> ApiException.notFound("Mentor not found"));
        if (!mentor.mentor || mentor.hidden) {
            throw ApiException.badRequest("This student is not offering mentorship");
        }
        MentorshipRequest r = new MentorshipRequest();
        r.menteeId = menteeId;
        r.mentorId = req.mentorId();
        r.topic = TextUtil.clean(req.topic());
        r.message = TextUtil.clean(req.message());
        r.dedupeKey = menteeId + "|" + req.mentorId();
        if (repository.findByDedupeKey(r.dedupeKey).isPresent()) {
            throw ApiException.conflict("You already have an open mentorship request with this mentor");
        }
        try {
            r = repository.save(r);
        } catch (DuplicateKeyException ex) {
            throw ApiException.conflict("You already have an open mentorship request with this mentor");
        }
        notifications.notify(r.mentorId, NotificationType.MENTORSHIP_REQUEST, "New mentorship request",
                mapper.card(menteeId).fullName() + " asked for help with " + r.topic, "/mentorship");
        return toResponse(List.of(r)).get(0);
    }

    public List<MentorshipResponse> received(String mentorId) {
        return toResponse(repository.findByMentorIdOrderByCreatedAtDesc(mentorId));
    }

    public List<MentorshipResponse> sent(String menteeId) {
        return toResponse(repository.findByMenteeIdOrderByCreatedAtDesc(menteeId));
    }

    public MentorshipResponse decide(String mentorId, String id, boolean accept, String note) {
        MentorshipRequest r = require(id);
        if (!r.mentorId.equals(mentorId)) {
            throw ApiException.forbidden("Only the mentor can answer this request");
        }
        if (r.status != MentorshipStatus.PENDING) {
            throw ApiException.conflict("This request has already been answered");
        }
        r.status = accept ? MentorshipStatus.ACCEPTED : MentorshipStatus.REJECTED;
        r.responseNote = TextUtil.clean(note);
        if (!accept) {
            r.dedupeKey = null;
        }
        repository.save(r);
        notifications.notify(r.menteeId, NotificationType.MENTORSHIP_UPDATE,
                accept ? "Mentorship accepted" : "Mentorship declined",
                mapper.card(mentorId).fullName() + (accept ? " accepted your request" : " could not take your request"),
                "/mentorship");
        return toResponse(List.of(r)).get(0);
    }

    public MentorshipResponse complete(String userId, String id) {
        MentorshipRequest r = require(id);
        if (!r.mentorId.equals(userId) && !r.menteeId.equals(userId)) {
            throw ApiException.forbidden("This mentorship is not yours");
        }
        if (r.status != MentorshipStatus.ACCEPTED) {
            throw ApiException.conflict("Only an accepted mentorship can be completed");
        }
        r.status = MentorshipStatus.COMPLETED;
        r.dedupeKey = null;
        repository.save(r);
        String other = r.mentorId.equals(userId) ? r.menteeId : r.mentorId;
        notifications.notify(other, NotificationType.MENTORSHIP_UPDATE, "Mentorship completed",
                mapper.card(userId).fullName() + " marked your mentorship as completed", "/mentorship");
        reputation.refresh(r.mentorId);
        return toResponse(List.of(r)).get(0);
    }

    public MentorshipResponse feedback(String menteeId, String id, MentorshipFeedbackRequest req) {
        MentorshipRequest r = require(id);
        if (!r.menteeId.equals(menteeId)) {
            throw ApiException.forbidden("Only the mentee can leave mentoring feedback");
        }
        if (r.status != MentorshipStatus.COMPLETED) {
            throw ApiException.badRequest("Feedback opens once the mentorship is completed");
        }
        if (r.rating != null) {
            throw ApiException.conflict("You already left feedback for this mentorship");
        }
        r.rating = req.rating();
        r.review = TextUtil.clean(req.review());
        repository.save(r);
        notifications.notify(r.mentorId, NotificationType.FEEDBACK_RECEIVED, "Mentoring feedback",
                mapper.card(menteeId).fullName() + " rated your mentoring " + req.rating() + " out of 5", "/mentorship");
        return toResponse(List.of(r)).get(0);
    }

    private MentorshipRequest require(String id) {
        return repository.findById(id).orElseThrow(() -> ApiException.notFound("Mentorship request not found"));
    }

    private List<MentorshipResponse> toResponse(List<MentorshipRequest> list) {
        List<String> people = new ArrayList<>();
        list.forEach(r -> {
            people.add(r.menteeId);
            people.add(r.mentorId);
        });
        Map<String, StudentCard> cards = mapper.cards(people);
        return list.stream().map(r -> new MentorshipResponse(r.id, cards.get(r.menteeId), cards.get(r.mentorId), r.topic,
                r.message, r.status, r.responseNote, r.rating, r.review, r.createdAt)).toList();
    }
}
