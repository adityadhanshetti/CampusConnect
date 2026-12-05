package com.campusconnect.repository;

import com.campusconnect.model.Discussion;
import java.util.*;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface DiscussionRepository extends MongoRepository<Discussion, String> {
    void deleteByAuthorId(String authorId);
    long countByAuthorId(String authorId);
}

