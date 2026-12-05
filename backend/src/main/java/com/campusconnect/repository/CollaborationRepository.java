package com.campusconnect.repository;

import com.campusconnect.model.Collaboration;
import java.util.*;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface CollaborationRepository extends MongoRepository<Collaboration, String> {
    List<Collaboration> findByMemberIdsOrderByUpdatedAtDesc(String memberId);
    Optional<Collaboration> findByHelpRequestId(String helpRequestId);
    long countByStatus(com.campusconnect.enums.CollaborationStatus status);
}

