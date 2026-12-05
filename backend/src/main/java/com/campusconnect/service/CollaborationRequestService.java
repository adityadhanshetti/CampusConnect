package com.campusconnect.service;

import com.campusconnect.dto.HelpRequestDtos.CollabRequestCreate;
import com.campusconnect.dto.HelpRequestDtos.CollabRequestResponse;
import com.campusconnect.dto.HelpRequestDtos.HelpRequestRef;
import com.campusconnect.dto.ProfileDtos.StudentCard;
import com.campusconnect.enums.AccountStatus;
import com.campusconnect.enums.CollaborationType;
import com.campusconnect.enums.HelpRequestStatus;
import com.campusconnect.enums.NotificationType;
import com.campusconnect.enums.RequestDirection;
import com.campusconnect.enums.RequestStatus;
import com.campusconnect.exception.ApiException;
import com.campusconnect.mapper.DtoMapper;
import com.campusconnect.model.Collaboration;
import com.campusconnect.model.CollaborationRequest;
import com.campusconnect.model.HelpRequest;
import com.campusconnect.model.User;
import com.campusconnect.repository.CollaborationRepository;
import com.campusconnect.repository.CollaborationRequestRepository;
import com.campusconnect.repository.HelpRequestRepository;
import com.campusconnect.repository.UserRepository;
import com.campusconnect.util.TextUtil;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

@Service
public class CollaborationRequestService {

    private final CollaborationRequestRepository repository;
    private final HelpRequestRepository helpRequests;
    private final CollaborationRepository collaborations;
    private final UserRepository users;
    private final DtoMapper mapper;
    private final NotificationService notifications;

    public CollaborationRequestService(CollaborationRequestRepository repository, HelpRequestRepository helpRequests,
                                       CollaborationRepository collaborations, UserRepository users, DtoMapper mapper,
                                       NotificationService notifications) {
        this.repository = repository;
        this.helpRequests = helpRequests;
        this.collaborations = collaborations;
        this.users = users;
        this.mapper = mapper;
        this.notifications = notifications;
    }

    public CollabRequestResponse send(String senderId, CollabRequestCreate req) {
        if (senderId.equals(req.receiverId())) {
            throw ApiException.badRequest("You cannot send a request to yourself");
        }
        User receiver = users.findById(req.receiverId()).orElseThrow(() -> ApiException.notFound("Student not found"));
        if (receiver.status != AccountStatus.ACTIVE || !receiver.emailVerified) {
            throw ApiException.badRequest("This student is not available for collaboration");
        }

        CollaborationRequest r = new CollaborationRequest();
        r.senderId = senderId;
        r.receiverId = receiver.id;
        r.message = TextUtil.clean(req.message());
        r.skills = TextUtil.cleanList(req.skills());
        r.projectTitle = TextUtil.clean(req.projectTitle());
        r.direction = RequestDirection.OFFER;

        if (req.helpRequestId() != null && !req.helpRequestId().isBlank()) {
            HelpRequest h = helpRequests.findById(req.helpRequestId())
                    .orElseThrow(() -> ApiException.notFound("Help request not found"));
            if (h.status == HelpRequestStatus.CLOSED) {
                throw ApiException.badRequest("This help request is closed");
            }
            if (senderId.equals(h.ownerId)) {
                r.direction = RequestDirection.INVITE;
            } else if (!req.receiverId().equals(h.ownerId)) {
                throw ApiException.badRequest("Requests about this post must be sent to the person who posted it");
            }
            r.helpRequestId = h.id;
            Collaboration existing = collaborations.findByHelpRequestId(h.id).orElse(null);
            if (existing != null && existing.memberIds.size() >= existing.memberLimit) {
                throw ApiException.badRequest("This workspace already has all the collaborators it needs");
            }
            String helper = r.direction == RequestDirection.INVITE ? receiver.id : senderId;
            if (existing != null && existing.memberIds.contains(helper)) {
                throw ApiException.conflict("This student is already part of the workspace");
            }
        }

        String keyTail = r.helpRequestId == null ? "none" : r.helpRequestId;
        r.dedupeKey = senderId + "|" + receiver.id + "|" + keyTail;
        String reverseKey = receiver.id + "|" + senderId + "|" + keyTail;
        if (repository.findByDedupeKey(r.dedupeKey).isPresent()) {
            throw ApiException.conflict("You already have an open request with this student for this project");
        }
        if (repository.findByDedupeKey(reverseKey).isPresent()) {
            throw ApiException.conflict("This student already sent you a request. Check your received requests.");
        }
        try {
            r = repository.save(r);
        } catch (DuplicateKeyException ex) {
            throw ApiException.conflict("You already have an open request with this student for this project");
        }

        StudentCard sender = mapper.card(senderId);
        notifications.notify(receiver.id, NotificationType.COLLABORATION_REQUEST,
                r.direction == RequestDirection.INVITE ? "Collaboration invitation" : "New collaboration request",
                sender.fullName() + " wants to collaborate with you", "/requests");
        return toResponse(List.of(r)).get(0);
    }

    public CollabRequestResponse accept(String userId, String id) {
        CollaborationRequest r = requirePending(id, userId, true);
        HelpRequest h = r.helpRequestId == null ? null : helpRequests.findById(r.helpRequestId).orElse(null);
        if (h != null && h.status == HelpRequestStatus.CLOSED) {
            throw ApiException.badRequest("This help request is closed");
        }
        String ownerId;
        String helperId;
        if (h != null) {
            ownerId = h.ownerId;
            helperId = r.direction == RequestDirection.INVITE ? r.receiverId : r.senderId;
        } else {
            ownerId = r.receiverId;
            helperId = r.senderId;
        }

        Collaboration c = h == null ? null : collaborations.findByHelpRequestId(h.id).orElse(null);
        if (c == null) {
            c = new Collaboration();
            c.helpRequestId = h == null ? null : h.id;
            c.ownerId = ownerId;
            c.memberIds = new ArrayList<>(List.of(ownerId, helperId));
            c.title = h != null ? h.title : (r.projectTitle != null && !r.projectTitle.isBlank() ? r.projectTitle
                    : "Collaboration: " + mapper.card(r.senderId).fullName() + " and " + mapper.card(r.receiverId).fullName());
            c.description = h != null ? (h.projectDescription != null && !h.projectDescription.isBlank()
                    ? h.projectDescription : h.description) : r.message;
            c.requiredSkills = h != null ? h.requiredSkills : r.skills;
            c.startDate = LocalDate.now();
            c.deadline = h == null ? null : h.expectedCompletionDate;
            c.memberLimit = h != null && h.collaborationType == CollaborationType.GROUP ? h.collaboratorsNeeded + 1 : 2;
        } else {
            if (c.memberIds.size() >= c.memberLimit) {
                throw ApiException.badRequest("This workspace already has all the collaborators it needs");
            }
            if (!c.memberIds.contains(helperId)) {
                c.memberIds.add(helperId);
            }
        }
        c = collaborations.save(c);

        if (h != null) {
            h.status = HelpRequestStatus.IN_PROGRESS;
            h.collaborationId = c.id;
            helpRequests.save(h);
        }
        r.status = RequestStatus.ACCEPTED;
        r.collaborationId = c.id;
        repository.save(r);

        String link = "/collaborations/" + c.id;
        String title = c.title;
        notifications.notify(r.senderId, NotificationType.REQUEST_ACCEPTED, "Request accepted",
                mapper.card(r.receiverId).fullName() + " accepted. Your workspace \"" + title + "\" is ready.", link);
        notifications.notify(r.receiverId, NotificationType.REQUEST_ACCEPTED, "Workspace created",
                "Your workspace \"" + title + "\" is ready.", link);
        return toResponse(List.of(r)).get(0);
    }

    public CollabRequestResponse reject(String userId, String id) {
        CollaborationRequest r = requirePending(id, userId, true);
        r.status = RequestStatus.REJECTED;
        r.dedupeKey = null;
        repository.save(r);
        notifications.notify(r.senderId, NotificationType.REQUEST_REJECTED, "Request declined",
                mapper.card(r.receiverId).fullName() + " declined your collaboration request", "/requests");
        notifications.notify(r.receiverId, NotificationType.REQUEST_REJECTED, "Request declined",
                "You declined the request from " + mapper.card(r.senderId).fullName(), "/requests");
        return toResponse(List.of(r)).get(0);
    }

    public CollabRequestResponse cancel(String userId, String id) {
        CollaborationRequest r = requirePending(id, userId, false);
        r.status = RequestStatus.CANCELLED;
        r.dedupeKey = null;
        repository.save(r);
        notifications.notify(r.receiverId, NotificationType.REQUEST_REJECTED, "Request withdrawn",
                mapper.card(r.senderId).fullName() + " withdrew their request", "/requests");
        return toResponse(List.of(r)).get(0);
    }

    public List<CollabRequestResponse> received(String userId, RequestStatus status) {
        return toResponse(repository.findByReceiverIdOrderByCreatedAtDesc(userId).stream()
                .filter(r -> status == null || r.status == status).toList());
    }

    public List<CollabRequestResponse> sent(String userId, RequestStatus status) {
        return toResponse(repository.findBySenderIdOrderByCreatedAtDesc(userId).stream()
                .filter(r -> status == null || r.status == status).toList());
    }

    public List<CollabRequestResponse> toResponse(List<CollaborationRequest> list) {
        List<String> people = new ArrayList<>();
        list.forEach(r -> {
            people.add(r.senderId);
            people.add(r.receiverId);
        });
        Map<String, StudentCard> cards = mapper.cards(people);
        List<String> postIds = list.stream().map(r -> r.helpRequestId).filter(java.util.Objects::nonNull).distinct().toList();
        Map<String, HelpRequest> posts = new HashMap<>();
        helpRequests.findAllById(postIds).forEach(h -> posts.put(h.id, h));
        return list.stream().map(r -> {
            HelpRequest h = r.helpRequestId == null ? null : posts.get(r.helpRequestId);
            HelpRequestRef ref = h != null ? new HelpRequestRef(h.id, h.title, h.category)
                    : (r.projectTitle != null && !r.projectTitle.isBlank() ? new HelpRequestRef(null, r.projectTitle, null) : null);
            return new CollabRequestResponse(r.id, cards.get(r.senderId), cards.get(r.receiverId), ref,
                    r.direction.name(), r.message, r.skills, r.status, r.collaborationId, r.createdAt, r.updatedAt);
        }).collect(Collectors.toList());
    }

    private CollaborationRequest requirePending(String id, String userId, boolean asReceiver) {
        CollaborationRequest r = repository.findById(id).orElseThrow(() -> ApiException.notFound("Request not found"));
        String expected = asReceiver ? r.receiverId : r.senderId;
        if (!expected.equals(userId)) {
            throw ApiException.forbidden(asReceiver ? "Only the receiver can answer this request" : "Only the sender can cancel this request");
        }
        if (r.status != RequestStatus.PENDING) {
            throw ApiException.conflict("This request has already been " + r.status.name().toLowerCase());
        }
        return r;
    }
}
