package com.campusconnect.service;

import com.campusconnect.dto.CollaborationDtos.MessageResponse;
import com.campusconnect.dto.ProfileDtos.StudentCard;
import com.campusconnect.enums.CollaborationStatus;
import com.campusconnect.enums.NotificationType;
import com.campusconnect.exception.ApiException;
import com.campusconnect.mapper.DtoMapper;
import com.campusconnect.model.Collaboration;
import com.campusconnect.model.Message;
import com.campusconnect.repository.MessageRepository;
import com.campusconnect.util.PageResponse;
import com.campusconnect.util.TextUtil;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

@Service
public class ChatService {

    private final MessageRepository messages;
    private final CollaborationService collaborations;
    private final SimpMessagingTemplate messaging;
    private final NotificationService notifications;
    private final DtoMapper mapper;

    public ChatService(MessageRepository messages, CollaborationService collaborations,
                       SimpMessagingTemplate messaging, NotificationService notifications, DtoMapper mapper) {
        this.messages = messages;
        this.collaborations = collaborations;
        this.messaging = messaging;
        this.notifications = notifications;
        this.mapper = mapper;
    }

    /** Page 0 is the newest messages. Items inside a page are returned oldest first, ready to display. */
    public PageResponse<MessageResponse> history(String userId, String collaborationId, int page, int size) {
        collaborations.requireMember(collaborationId, userId);
        PageRequest pr = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Message> result = messages.findByCollaborationId(collaborationId, pr);
        List<Message> items = new ArrayList<>(result.getContent());
        Collections.reverse(items);
        Map<String, StudentCard> cards = mapper.cards(items.stream().map(m -> m.senderId).toList());
        return PageResponse.of(items.stream().map(m -> toDto(m, cards.get(m.senderId))).toList(), result.getNumber(),
                result.getSize(), result.getTotalElements());
    }

    /** Saves the message and pushes it to everyone subscribed to the workspace topic. */
    public MessageResponse send(String userId, String collaborationId, String content) {
        Collaboration c = collaborations.requireMember(collaborationId, userId);
        if (c.status == CollaborationStatus.COMPLETED) {
            throw ApiException.badRequest("This collaboration is completed, so chat is read only");
        }
        String clean = TextUtil.clean(content);
        if (clean == null || clean.isBlank()) {
            throw ApiException.badRequest("Write a message first");
        }
        if (clean.length() > 2000) {
            throw ApiException.badRequest("Messages can be at most 2000 characters");
        }
        StudentCard sender = mapper.card(userId);
        Message m = new Message();
        m.collaborationId = collaborationId;
        m.senderId = userId;
        m.senderName = sender.fullName();
        m.content = clean;
        m = messages.save(m);
        MessageResponse dto = toDto(m, sender);
        messaging.convertAndSend("/topic/collab." + collaborationId, dto);
        for (String member : c.memberIds) {
            if (!member.equals(userId)) {
                notifications.notifyOnce(member, NotificationType.NEW_MESSAGE, "New messages in " + c.title,
                        sender.fullName() + ": " + (clean.length() > 80 ? clean.substring(0, 80) + "..." : clean),
                        "/collaborations/" + collaborationId);
            }
        }
        return dto;
    }

    private MessageResponse toDto(Message m, StudentCard sender) {
        return new MessageResponse(m.id, m.collaborationId, m.senderId, m.senderName,
                sender == null ? null : sender.photoUrl(), m.content, m.createdAt);
    }
}
