package com.campusconnect.repository;

import com.campusconnect.model.Task;
import java.util.*;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface TaskRepository extends MongoRepository<Task, String> {
    List<Task> findByCollaborationIdOrderByCreatedAtAsc(String collaborationId);
    List<Task> findByAssigneeIdAndStatusNotOrderByDeadlineAsc(String assigneeId, com.campusconnect.enums.TaskStatus status);
    long countByCollaborationId(String collaborationId);
    long countByCollaborationIdAndStatus(String collaborationId, com.campusconnect.enums.TaskStatus status);
    void deleteByCollaborationId(String collaborationId);
}

