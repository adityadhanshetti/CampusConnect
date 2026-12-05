package com.campusconnect.repository;

import com.campusconnect.model.HelpRequest;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface HelpRequestRepository extends MongoRepository<HelpRequest, String> {
    Page<HelpRequest> findByOwnerId(String ownerId, Pageable pageable);
    List<HelpRequest> findByOwnerIdOrderByCreatedAtDesc(String ownerId);
    List<HelpRequest> findTop6ByStatusOrderByCreatedAtDesc(com.campusconnect.enums.HelpRequestStatus status);
    long countByStatus(com.campusconnect.enums.HelpRequestStatus status);
    void deleteByOwnerId(String ownerId);
}

