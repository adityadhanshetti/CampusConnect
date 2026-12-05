package com.campusconnect.service;

import com.campusconnect.dto.ProfileDtos.RecommendationDto;
import com.campusconnect.enums.AvailabilityStatus;
import com.campusconnect.enums.HelpRequestStatus;
import com.campusconnect.exception.ApiException;
import com.campusconnect.model.HelpRequest;
import com.campusconnect.model.StudentProfile;
import com.campusconnect.repository.HelpRequestRepository;
import com.campusconnect.repository.StudentProfileRepository;
import com.campusconnect.service.RecommendationStrategy.Context;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

/** Builds the matching context and delegates the scoring to whichever strategy is configured. */
@Service
public class RecommendationService {

    private static final int CANDIDATE_CAP = 1000;

    private final RecommendationStrategy strategy;
    private final StudentProfileRepository profiles;
    private final HelpRequestRepository helpRequests;
    private final MongoTemplate mongo;

    public RecommendationService(RecommendationStrategy strategy, StudentProfileRepository profiles,
                                 HelpRequestRepository helpRequests, MongoTemplate mongo) {
        this.strategy = strategy;
        this.profiles = profiles;
        this.helpRequests = helpRequests;
        this.mongo = mongo;
    }

    /** Students who fit one specific help request. */
    public List<RecommendationDto> forHelpRequest(String viewerId, String helpRequestId, int limit) {
        HelpRequest post = helpRequests.findById(helpRequestId)
                .orElseThrow(() -> ApiException.notFound("Help request not found"));
        StudentProfile owner = profiles.findByUserId(post.ownerId).orElse(null);
        Context ctx = new Context(post.ownerId, post.requiredSkills, post.category,
                owner == null ? List.of() : owner.interests, owner == null ? null : owner.department, post.difficulty);
        return strategy.rank(ctx, candidates(post.ownerId), limit);
    }

    /**
     * General suggestions for the signed in student. When they have open help requests those drive the match,
     * otherwise their own interests do.
     */
    public List<RecommendationDto> forStudent(String viewerId, int limit) {
        StudentProfile me = profiles.findByUserId(viewerId).orElse(null);
        List<HelpRequest> open = helpRequests.findByOwnerIdOrderByCreatedAtDesc(viewerId).stream()
                .filter(h -> h.status != HelpRequestStatus.CLOSED).toList();
        Set<String> skills = new LinkedHashSet<>();
        open.forEach(h -> skills.addAll(h.requiredSkills));
        HelpRequest latest = open.isEmpty() ? null : open.get(0);
        Context ctx = new Context(viewerId, List.copyOf(skills), latest == null ? null : latest.category,
                me == null ? List.of() : me.interests, me == null ? null : me.department,
                latest == null ? null : latest.difficulty);
        return strategy.rank(ctx, candidates(viewerId), limit);
    }

    private List<StudentProfile> candidates(String excludeUserId) {
        Query q = new Query(new Criteria().andOperator(
                Criteria.where("hidden").ne(true),
                Criteria.where("availability").ne(AvailabilityStatus.UNAVAILABLE),
                Criteria.where("userId").ne(new org.bson.types.ObjectId(excludeUserId))))
                .with(PageRequest.of(0, CANDIDATE_CAP));
        return mongo.find(q, StudentProfile.class);
    }
}
