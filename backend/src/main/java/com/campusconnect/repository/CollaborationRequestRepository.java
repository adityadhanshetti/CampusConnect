package com.campusconnect.repository;

import com.campusconnect.model.CollaborationRequest;
import java.util.*;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface CollaborationRequestRepository extends MongoRepository<CollaborationRequest, String> {
    List<CollaborationRequest> findByReceiverIdOrderByCreatedAtDesc(String receiverId);
    List<CollaborationRequest> findBySenderIdOrderByCreatedAtDesc(String senderId);
    List<CollaborationRequest> findByCollaborationId(String collaborationId);
    List<CollaborationRequest> findByHelpRequestId(String helpRequestId);
    long countByReceiverIdAndStatus(String receiverId, com.campusconnect.enums.RequestStatus status);
    long countByStatus(com.campusconnect.enums.RequestStatus status);
    Optional<CollaborationRequest> findByDedupeKey(String dedupeKey);
    List<CollaborationRequest> findBySenderIdAndHelpRequestIdIn(String senderId, Collection<String> helpRequestIds);
    long countByHelpRequestIdAndStatus(String helpRequestId, com.campusconnect.enums.RequestStatus status);
}

