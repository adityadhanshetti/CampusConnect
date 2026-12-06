package com.campusconnect.repository;

import com.campusconnect.model.Feedback;
import java.util.*;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface FeedbackRepository extends MongoRepository<Feedback, String> {
    List<Feedback> findByRevieweeIdOrderByCreatedAtDesc(String revieweeId);
    List<Feedback> findByCollaborationId(String collaborationId);
    boolean existsByCollaborationIdAndReviewerIdAndRevieweeId(String collaborationId, String reviewerId, String revieweeId);
    void deleteByCollaborationId(String collaborationId);
}

