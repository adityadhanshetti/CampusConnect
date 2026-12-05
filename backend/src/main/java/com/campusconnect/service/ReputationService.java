package com.campusconnect.service;

import com.campusconnect.dto.MiscDtos.FeedbackResponse;
import com.campusconnect.dto.MiscDtos.ReputationResponse;
import com.campusconnect.enums.CollaborationStatus;
import com.campusconnect.enums.MentorshipStatus;
import com.campusconnect.mapper.DtoMapper;
import com.campusconnect.model.Collaboration;
import com.campusconnect.model.Feedback;
import com.campusconnect.model.StudentProfile;
import com.campusconnect.repository.CollaborationRepository;
import com.campusconnect.repository.FeedbackRepository;
import com.campusconnect.repository.MentorshipRequestRepository;
import com.campusconnect.repository.StudentProfileRepository;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Reputation is always derived from real data (completed workspaces and verified feedback), never edited by hand.
 */
@Service
public class ReputationService {

    private final FeedbackRepository feedback;
    private final CollaborationRepository collaborations;
    private final StudentProfileRepository profiles;
    private final MentorshipRequestRepository mentorships;
    private final DtoMapper mapper;

    public ReputationService(FeedbackRepository feedback, CollaborationRepository collaborations,
                             StudentProfileRepository profiles, MentorshipRequestRepository mentorships,
                             DtoMapper mapper) {
        this.feedback = feedback;
        this.collaborations = collaborations;
        this.profiles = profiles;
        this.mentorships = mentorships;
        this.mapper = mapper;
    }

    /** Recomputes the counters and badges stored on the profile. */
    public void refresh(String userId) {
        StudentProfile p = profiles.findByUserId(userId).orElse(null);
        if (p == null) {
            return;
        }
        List<Feedback> reviews = feedback.findByRevieweeIdOrderByCreatedAtDesc(userId);
        long completed = collaborations.findByMemberIdsOrderByUpdatedAtDesc(userId).stream()
                .filter(c -> c.status == CollaborationStatus.COMPLETED).count();
        p.completedCollaborations = (int) completed;
        p.ratingCount = reviews.size();
        p.avgRating = reviews.isEmpty() ? 0 : reviews.stream().mapToInt(f -> f.overall).average().orElse(0);

        double comm = reviews.stream().mapToInt(f -> f.communication).average().orElse(0);
        double tech = reviews.stream().mapToInt(f -> f.technical).average().orElse(0);
        List<String> badges = new ArrayList<>();
        if (completed >= 1) badges.add("First collaboration");
        if (completed >= 3) badges.add("Team player");
        if (completed >= 10) badges.add("Seasoned collaborator");
        if (reviews.size() >= 3 && p.avgRating >= 4.5) badges.add("Highly rated");
        if (reviews.size() >= 3 && comm >= 4.5) badges.add("Great communicator");
        if (reviews.size() >= 3 && tech >= 4.5) badges.add("Technical expert");
        if (mentorships.countByMentorIdAndStatus(userId, MentorshipStatus.COMPLETED) >= 1) badges.add("Mentor");
        p.badges = badges;
        profiles.save(p);
    }

    public ReputationResponse summary(String userId) {
        List<Feedback> reviews = feedback.findByRevieweeIdOrderByCreatedAtDesc(userId);
        StudentProfile p = profiles.findByUserId(userId).orElse(null);
        Set<String> skills = new LinkedHashSet<>();
        for (Collaboration c : collaborations.findByMemberIdsOrderByUpdatedAtDesc(userId)) {
            if (c.status == CollaborationStatus.COMPLETED) {
                skills.addAll(c.requiredSkills);
            }
        }
        Map<String, Collaboration> byId = collaborations.findAllById(
                reviews.stream().map(f -> f.collaborationId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(c -> c.id, c -> c));
        var reviewers = mapper.cards(reviews.stream().map(f -> f.reviewerId).toList());
        List<FeedbackResponse> list = reviews.stream().map(f -> new FeedbackResponse(f.id, f.collaborationId,
                byId.containsKey(f.collaborationId) ? byId.get(f.collaborationId).title : null, reviewers.get(f.reviewerId), f.revieweeId,
                f.overall, f.technical, f.communication, f.teamwork, f.review, f.createdAt)).toList();
        return new ReputationResponse(p == null ? 0 : DtoMapper.round1(p.avgRating), p == null ? 0 : p.ratingCount,
                p == null ? 0 : p.completedCollaborations,
                DtoMapper.round1(reviews.stream().mapToInt(f -> f.technical).average().orElse(0)),
                DtoMapper.round1(reviews.stream().mapToInt(f -> f.communication).average().orElse(0)),
                DtoMapper.round1(reviews.stream().mapToInt(f -> f.teamwork).average().orElse(0)),
                p == null ? List.of() : p.badges, new ArrayList<>(skills), list);
    }
}
