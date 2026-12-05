package com.campusconnect.repository;

import com.campusconnect.model.MentorshipRequest;
import java.util.*;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface MentorshipRequestRepository extends MongoRepository<MentorshipRequest, String> {
    List<MentorshipRequest> findByMentorIdOrderByCreatedAtDesc(String mentorId);
    List<MentorshipRequest> findByMenteeIdOrderByCreatedAtDesc(String menteeId);
    Optional<MentorshipRequest> findByDedupeKey(String dedupeKey);
    long countByMentorIdAndStatus(String mentorId, com.campusconnect.enums.MentorshipStatus status);
}

