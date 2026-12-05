package com.campusconnect.repository;

import com.campusconnect.model.Comment;
import java.util.*;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface CommentRepository extends MongoRepository<Comment, String> {
    List<Comment> findByDiscussionIdOrderByCreatedAtAsc(String discussionId);
    void deleteByDiscussionId(String discussionId);
    void deleteByParentId(String parentId);
}

