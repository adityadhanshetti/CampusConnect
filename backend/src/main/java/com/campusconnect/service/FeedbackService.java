package com.campusconnect.service;

import com.campusconnect.dto.MiscDtos.FeedbackRequest;
import com.campusconnect.dto.MiscDtos.FeedbackResponse;
import com.campusconnect.enums.CollaborationStatus;
import com.campusconnect.enums.NotificationType;
import com.campusconnect.enums.TaskStatus;
import com.campusconnect.exception.ApiException;
import com.campusconnect.mapper.DtoMapper;
import com.campusconnect.model.Collaboration;
import com.campusconnect.model.Feedback;
import com.campusconnect.repository.FeedbackRepository;
import com.campusconnect.repository.MessageRepository;
import com.campusconnect.repository.TaskRepository;
import com.campusconnect.util.TextUtil;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

/**
 * Feedback is only possible between real members of a completed workspace that showed genuine activity,
 * once per reviewer and teammate. That keeps ratings from being farmed with throwaway accounts.
 */
@Service
public class FeedbackService {

    /** A workspace needs at least one finished task or this many chat messages before it can produce ratings. */
    private static final int MIN_MESSAGES = 5;

    private final FeedbackRepository feedback;
    private final CollaborationService collaborations;
    private final TaskRepository tasks;
    private final MessageRepository messages;
    private final ReputationService reputation;
    private final NotificationService notifications;
    private final DtoMapper mapper;

    public FeedbackService(FeedbackRepository feedback, CollaborationService collaborations, TaskRepository tasks,
                           MessageRepository messages, ReputationService reputation,
                           NotificationService notifications, DtoMapper mapper) {
        this.feedback = feedback;
        this.collaborations = collaborations;
        this.tasks = tasks;
        this.messages = messages;
        this.reputation = reputation;
        this.notifications = notifications;
        this.mapper = mapper;
    }

    public FeedbackResponse submit(String reviewerId, FeedbackRequest req) {
        if (reviewerId.equals(req.revieweeId())) {
            throw ApiException.badRequest("You cannot review yourself");
        }
        Collaboration c = collaborations.requireMember(req.collaborationId(), reviewerId);
        if (c.status != CollaborationStatus.COMPLETED) {
            throw ApiException.badRequest("Feedback opens once the collaboration is marked as completed");
        }
        if (!c.memberIds.contains(req.revieweeId())) {
            throw ApiException.badRequest("You can only review members of this collaboration");
        }
        boolean active = tasks.countByCollaborationIdAndStatus(c.id, TaskStatus.COMPLETED) >= 1
                || messages.countByCollaborationId(c.id) >= MIN_MESSAGES;
        if (!active) {
            throw ApiException.badRequest("This workspace had too little activity to be rated. Finish a task or chat first.");
        }
        if (feedback.existsByCollaborationIdAndReviewerIdAndRevieweeId(c.id, reviewerId, req.revieweeId())) {
            throw ApiException.conflict("You already reviewed this teammate for this collaboration");
        }
        Feedback f = new Feedback();
        f.collaborationId = c.id;
        f.reviewerId = reviewerId;
        f.revieweeId = req.revieweeId();
        f.overall = req.overall();
        f.technical = req.technical();
        f.communication = req.communication();
        f.teamwork = req.teamwork();
        f.review = TextUtil.clean(req.review());
        try {
            f = feedback.save(f);
        } catch (DuplicateKeyException ex) {
            throw ApiException.conflict("You already reviewed this teammate for this collaboration");
        }
        reputation.refresh(req.revieweeId());
        notifications.notify(req.revieweeId(), NotificationType.FEEDBACK_RECEIVED, "New feedback",
                mapper.card(reviewerId).fullName() + " rated you " + req.overall() + " out of 5 for " + c.title,
                "/profile/" + req.revieweeId());
        return toResponse(f, c.title);
    }

    /** Feedback already given inside one workspace, visible to its members only. */
    public List<FeedbackResponse> forCollaboration(String userId, String collaborationId) {
        Collaboration c = collaborations.requireMember(collaborationId, userId);
        return feedback.findByCollaborationId(collaborationId).stream().map(f -> toResponse(f, c.title)).toList();
    }

    private FeedbackResponse toResponse(Feedback f, String collaborationTitle) {
        return new FeedbackResponse(f.id, f.collaborationId, collaborationTitle, mapper.card(f.reviewerId), f.revieweeId, f.overall,
                f.technical, f.communication, f.teamwork, f.review, f.createdAt);
    }
}
