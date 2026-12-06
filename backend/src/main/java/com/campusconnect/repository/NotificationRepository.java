package com.campusconnect.repository;

import com.campusconnect.model.Notification;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface NotificationRepository extends MongoRepository<Notification, String> {
    Page<Notification> findByUserId(String userId, Pageable pageable);
    long countByUserIdAndReadFalse(String userId);
    boolean existsByUserIdAndTypeAndLinkAndReadFalse(String userId, com.campusconnect.enums.NotificationType type, String link);
    List<Notification> findByUserIdAndReadFalse(String userId);
    void deleteByUserId(String userId);
}

