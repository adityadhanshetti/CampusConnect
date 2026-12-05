package com.campusconnect.service;

import com.campusconnect.dto.MiscDtos.NotificationPage;
import com.campusconnect.dto.MiscDtos.NotificationResponse;
import com.campusconnect.enums.NotificationType;
import com.campusconnect.exception.ApiException;
import com.campusconnect.model.Notification;
import com.campusconnect.repository.NotificationRepository;
import java.util.Collection;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository repository;
    private final SimpMessagingTemplate messaging;

    public NotificationService(NotificationRepository repository, SimpMessagingTemplate messaging) {
        this.repository = repository;
        this.messaging = messaging;
    }

    /** Stores the notification and pushes it to the user's open browser tabs. */
    public void notify(String userId, NotificationType type, String title, String message, String link) {
        if (userId == null) {
            return;
        }
        Notification n = new Notification();
        n.userId = userId;
        n.type = type;
        n.title = title;
        n.message = message;
        n.link = link;
        n = repository.save(n);
        try {
            messaging.convertAndSendToUser(userId, "/queue/notifications", toDto(n));
        } catch (Exception ex) {
            log.debug("Live push skipped: {}", ex.getMessage());
        }
    }

    /** For high volume events such as chat: one unread notification per conversation is enough. */
    public void notifyOnce(String userId, NotificationType type, String title, String message, String link) {
        if (!repository.existsByUserIdAndTypeAndLinkAndReadFalse(userId, type, link)) {
            notify(userId, type, title, message, link);
        }
    }

    public void notifyAll(Collection<String> userIds, String exceptUserId, NotificationType type, String title,
                          String message, String link) {
        for (String id : userIds) {
            if (!id.equals(exceptUserId)) {
                notify(id, type, title, message, link);
            }
        }
    }

    public NotificationPage list(String userId, boolean unreadOnly, int page, int size) {
        PageRequest pr = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50), Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Notification> result = repository.findByUserId(userId, pr);
        List<NotificationResponse> items = result.getContent().stream()
                .filter(n -> !unreadOnly || !n.read).map(this::toDto).toList();
        return new NotificationPage(items, unreadCount(userId), result.getNumber(), result.getTotalPages());
    }

    public long unreadCount(String userId) {
        return repository.countByUserIdAndReadFalse(userId);
    }

    public void markRead(String userId, String id) {
        Notification n = repository.findById(id).orElseThrow(() -> ApiException.notFound("Notification not found"));
        if (!n.userId.equals(userId)) {
            throw ApiException.forbidden("This notification belongs to someone else");
        }
        n.read = true;
        repository.save(n);
    }

    public void markAllRead(String userId) {
        List<Notification> unread = repository.findByUserIdAndReadFalse(userId);
        unread.forEach(n -> n.read = true);
        repository.saveAll(unread);
    }

    public void delete(String userId, String id) {
        Notification n = repository.findById(id).orElseThrow(() -> ApiException.notFound("Notification not found"));
        if (!n.userId.equals(userId)) {
            throw ApiException.forbidden("This notification belongs to someone else");
        }
        repository.delete(n);
    }

    public NotificationResponse toDto(Notification n) {
        return new NotificationResponse(n.id, n.type, n.title, n.message, n.link, n.read, n.createdAt);
    }
}
