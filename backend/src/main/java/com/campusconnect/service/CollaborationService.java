package com.campusconnect.service;

import com.campusconnect.dto.CollaborationDtos.*;
import com.campusconnect.enums.CollaborationStatus;
import com.campusconnect.enums.HelpRequestStatus;
import com.campusconnect.enums.NotificationType;
import com.campusconnect.enums.RequestStatus;
import com.campusconnect.enums.ResourceType;
import com.campusconnect.enums.TaskStatus;
import com.campusconnect.exception.ApiException;
import com.campusconnect.mapper.DtoMapper;
import com.campusconnect.model.Collaboration;
import com.campusconnect.model.CollaborationRequest;
import com.campusconnect.model.Milestone;
import com.campusconnect.model.ResourceItem;
import com.campusconnect.repository.CollaborationRepository;
import com.campusconnect.repository.CollaborationRequestRepository;
import com.campusconnect.repository.HelpRequestRepository;
import com.campusconnect.repository.TaskRepository;
import com.campusconnect.util.TextUtil;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class CollaborationService {

    private final CollaborationRepository repository;
    private final CollaborationRequestRepository requests;
    private final HelpRequestRepository helpRequests;
    private final TaskRepository tasks;
    private final DtoMapper mapper;
    private final NotificationService notifications;
    private final ReputationService reputation;

    public CollaborationService(CollaborationRepository repository, CollaborationRequestRepository requests,
                                HelpRequestRepository helpRequests, TaskRepository tasks, DtoMapper mapper,
                                NotificationService notifications, ReputationService reputation) {
        this.repository = repository;
        this.requests = requests;
        this.helpRequests = helpRequests;
        this.tasks = tasks;
        this.mapper = mapper;
        this.notifications = notifications;
        this.reputation = reputation;
    }

    /** Loads the workspace and makes sure the user belongs to it. Everything private goes through here. */
    public Collaboration requireMember(String collaborationId, String userId) {
        Collaboration c = repository.findById(collaborationId)
                .orElseThrow(() -> ApiException.notFound("Workspace not found"));
        if (!c.memberIds.contains(userId)) {
            throw ApiException.forbidden("Only members of this workspace can open it");
        }
        return c;
    }

    private Collaboration requireActive(String collaborationId, String userId) {
        Collaboration c = requireMember(collaborationId, userId);
        if (c.status == CollaborationStatus.COMPLETED) {
            throw ApiException.badRequest("This collaboration is completed, so it is read only");
        }
        return c;
    }

    public List<CollaborationResponse> listMine(String userId) {
        return repository.findByMemberIdsOrderByUpdatedAtDesc(userId).stream().map(this::toResponse).toList();
    }

    public CollaborationResponse get(String userId, String id) {
        return toResponse(requireMember(id, userId));
    }

    public CollaborationResponse update(String userId, String id, CollaborationUpdateRequest req) {
        Collaboration c = requireActive(id, userId);
        if (req.title() != null && !req.title().isBlank()) c.title = TextUtil.clean(req.title());
        if (req.description() != null) c.description = TextUtil.clean(req.description());
        if (req.deadline() != null) c.deadline = req.deadline();
        if (req.repoUrl() != null) c.repoUrl = TextUtil.safeUrl(req.repoUrl());
        return toResponse(repository.save(c));
    }

    public CollaborationResponse addMilestone(String userId, String id, MilestoneRequest req) {
        Collaboration c = requireActive(id, userId);
        Milestone m = new Milestone();
        m.id = UUID.randomUUID().toString();
        m.title = TextUtil.clean(req.title());
        m.dueDate = req.dueDate();
        c.milestones.add(m);
        notifyMembers(c, userId, NotificationType.PROJECT_UPDATE, "New milestone", m.title);
        return toResponse(repository.save(c));
    }

    public CollaborationResponse setMilestone(String userId, String id, String milestoneId, boolean completed) {
        Collaboration c = requireActive(id, userId);
        Milestone m = c.milestones.stream().filter(x -> x.id.equals(milestoneId)).findFirst()
                .orElseThrow(() -> ApiException.notFound("Milestone not found"));
        m.completed = completed;
        if (completed) {
            notifyMembers(c, userId, NotificationType.PROJECT_UPDATE, "Milestone reached", m.title);
        }
        return toResponse(repository.save(c));
    }

    public CollaborationResponse deleteMilestone(String userId, String id, String milestoneId) {
        Collaboration c = requireActive(id, userId);
        c.milestones.removeIf(x -> x.id.equals(milestoneId));
        return toResponse(repository.save(c));
    }

    public CollaborationResponse addResource(String userId, String id, ResourceRequest req) {
        Collaboration c = requireActive(id, userId);
        String url = TextUtil.safeUrl(req.url());
        if (req.type() != ResourceType.UPDATE && url == null) {
            throw ApiException.badRequest("Add a valid http(s) link or upload a file first");
        }
        ResourceItem r = new ResourceItem();
        r.id = UUID.randomUUID().toString();
        r.type = req.type();
        r.title = TextUtil.clean(req.title());
        r.url = url;
        r.note = TextUtil.clean(req.note());
        r.addedBy = userId;
        r.addedByName = mapper.card(userId).fullName();
        r.addedAt = Instant.now();
        c.resources.add(0, r);
        if (req.type() == ResourceType.GITHUB && url != null) {
            c.repoUrl = url;
        }
        String label = req.type() == ResourceType.UPDATE ? "Progress update" : "New resource";
        notifyMembers(c, userId, NotificationType.PROJECT_UPDATE, label + " in " + c.title, r.title);
        return toResponse(repository.save(c));
    }

    public CollaborationResponse deleteResource(String userId, String id, String resourceId) {
        Collaboration c = requireActive(id, userId);
        ResourceItem r = c.resources.stream().filter(x -> x.id.equals(resourceId)).findFirst()
                .orElseThrow(() -> ApiException.notFound("Resource not found"));
        if (!r.addedBy.equals(userId) && !c.ownerId.equals(userId)) {
            throw ApiException.forbidden("Only the person who added this or the workspace owner can remove it");
        }
        c.resources.remove(r);
        return toResponse(repository.save(c));
    }

    /** Owner closes the collaboration. This unlocks feedback and updates everyone's reputation. */
    public CollaborationResponse complete(String userId, String id) {
        Collaboration c = requireActive(id, userId);
        if (!c.ownerId.equals(userId)) {
            throw ApiException.forbidden("Only the workspace owner can mark the collaboration as completed");
        }
        c.status = CollaborationStatus.COMPLETED;
        c.completedAt = Instant.now();
        repository.save(c);

        for (CollaborationRequest r : requests.findByCollaborationId(id)) {
            if (r.status == RequestStatus.ACCEPTED) {
                r.status = RequestStatus.COMPLETED;
                r.dedupeKey = null;
                requests.save(r);
            }
        }
        if (c.helpRequestId != null) {
            helpRequests.findById(c.helpRequestId).ifPresent(h -> {
                h.status = HelpRequestStatus.CLOSED;
                helpRequests.save(h);
            });
        }
        c.memberIds.forEach(reputation::refresh);
        notifyMembers(c, userId, NotificationType.PROJECT_UPDATE, c.title + " is completed",
                "Leave feedback for your teammates from the workspace.");
        return toResponse(c);
    }

    public CollaborationResponse toResponse(Collaboration c) {
        Map<String, Long> counts = new LinkedHashMap<>();
        for (TaskStatus s : TaskStatus.values()) {
            counts.put(s.name(), tasks.countByCollaborationIdAndStatus(c.id, s));
        }
        long totalTasks = counts.values().stream().mapToLong(Long::longValue).sum();
        Double taskRatio = totalTasks == 0 ? null : (double) counts.get(TaskStatus.COMPLETED.name()) / totalTasks;
        Double milestoneRatio = c.milestones.isEmpty() ? null
                : (double) c.milestones.stream().filter(m -> m.completed).count() / c.milestones.size();
        int progress;
        if (c.status == CollaborationStatus.COMPLETED) {
            progress = 100;
        } else if (taskRatio != null && milestoneRatio != null) {
            progress = (int) Math.round((taskRatio + milestoneRatio) / 2 * 100);
        } else if (taskRatio != null) {
            progress = (int) Math.round(taskRatio * 100);
        } else if (milestoneRatio != null) {
            progress = (int) Math.round(milestoneRatio * 100);
        } else {
            progress = 0;
        }
        var members = mapper.cards(c.memberIds);
        return new CollaborationResponse(c.id, c.title, c.description, c.helpRequestId, c.ownerId,
                c.memberIds.stream().map(members::get).toList(), c.memberLimit, c.requiredSkills, c.startDate,
                c.deadline, c.status, c.completedAt, c.repoUrl, c.milestones, c.resources, progress, counts,
                c.createdAt, c.updatedAt);
    }

    private void notifyMembers(Collaboration c, String actorId, NotificationType type, String title, String message) {
        notifications.notifyAll(c.memberIds, actorId, type, title, message, "/collaborations/" + c.id);
    }
}
