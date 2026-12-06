package com.campusconnect.repository;

import com.campusconnect.model.Message;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface MessageRepository extends MongoRepository<Message, String> {
    Page<Message> findByCollaborationId(String collaborationId, Pageable pageable);
    long countByCollaborationId(String collaborationId);
    void deleteByCollaborationId(String collaborationId);
}

