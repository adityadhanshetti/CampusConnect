package com.campusconnect.service;

import com.campusconnect.dto.CollaborationDtos.TaskRequest;
import com.campusconnect.dto.CollaborationDtos.TaskResponse;
import com.campusconnect.dto.CollaborationDtos.TaskUpdateRequest;
import com.campusconnect.dto.ProfileDtos.StudentCard;
import com.campusconnect.enums.CollaborationStatus;
import com.campusconnect.enums.NotificationType;
import com.campusconnect.enums.TaskStatus;
import com.campusconnect.exception.ApiException;
import com.campusconnect.mapper.DtoMapper;
import com.campusconnect.model.Collaboration;
import com.campusconnect.model.Task;
import com.campusconnect.repository.CollaborationRepository;
import com.campusconnect.repository.TaskRepository;
import com.campusconnect.util.TextUtil;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class TaskService {

    private final TaskRepository tasks;
    private final CollaborationService collaborations;
    private final CollaborationRepository collaborationRepository;
    private final DtoMapper mapper;
    private final NotificationService notifications;

    public TaskService(TaskRepository tasks, CollaborationService collaborations,
                       CollaborationRepository collaborationRepository, DtoMapper mapper,
                       NotificationService notifications) {
        this.tasks = tasks;
        this.collaborations = collaborations;
        this.collaborationRepository = collaborationRepository;
        this.mapper = mapper;
        this.notifications = notifications;
    }

    public TaskResponse create(String userId, String collaborationId, TaskRequest req) {
        Collaboration c = collaborations.requireMember(collaborationId, userId);
        if (c.status == CollaborationStatus.COMPLETED) {
            throw ApiException.badRequest("This collaboration is completed, so it is read only");
        }
        Task t = new Task();
        t.collaborationId = collaborationId;
        t.createdBy = userId;
        t.title = TextUtil.clean(req.title());
        t.description = TextUtil.clean(req.description());
        t.deadline = req.deadline();
        t.assigneeId = validAssignee(c, req.assigneeId());
        t = tasks.save(t);
        if (t.assigneeId != null && !t.assigneeId.equals(userId)) {
            notifications.notify(t.assigneeId, NotificationType.TASK_ASSIGNED, "New task assigned",
                    mapper.card(userId).fullName() + " assigned you \"" + t.title + "\"", "/collaborations/" + c.id);
        }
        return toResponse(List.of(t), Map.of(c.id, c)).get(0);
    }

    public List<TaskResponse> list(String userId, String collaborationId) {
        Collaboration c = collaborations.requireMember(collaborationId, userId);
        return toResponse(tasks.findByCollaborationIdOrderByCreatedAtAsc(collaborationId), Map.of(c.id, c));
    }

    public TaskResponse update(String userId, String taskId, TaskUpdateRequest req) {
        Task t = tasks.findById(taskId).orElseThrow(() -> ApiException.notFound("Task not found"));
        Collaboration c = collaborations.requireMember(t.collaborationId, userId);
        if (c.status == CollaborationStatus.COMPLETED) {
            throw ApiException.badRequest("This collaboration is completed, so it is read only");
        }
        String previousAssignee = t.assigneeId;
        if (req.title() != null && !req.title().isBlank()) t.title = TextUtil.clean(req.title());
        if (req.description() != null) t.description = TextUtil.clean(req.description());
        if (req.deadline() != null) t.deadline = req.deadline();
        if (req.assigneeId() != null) {
            t.assigneeId = req.assigneeId().isBlank() ? null : validAssignee(c, req.assigneeId());
        }
        TaskStatus oldStatus = t.status;
        if (req.status() != null && req.status() != oldStatus) {
            t.status = req.status();
            t.completedAt = req.status() == TaskStatus.COMPLETED ? Instant.now() : null;
        }
        t = tasks.save(t);

        String actor = mapper.card(userId).fullName();
        if (t.assigneeId != null && !t.assigneeId.equals(previousAssignee) && !t.assigneeId.equals(userId)) {
            notifications.notify(t.assigneeId, NotificationType.TASK_ASSIGNED, "New task assigned",
                    actor + " assigned you \"" + t.title + "\"", "/collaborations/" + c.id);
        }
        if (t.status == TaskStatus.COMPLETED && oldStatus != TaskStatus.COMPLETED) {
            notifications.notifyAll(c.memberIds, userId, NotificationType.TASK_COMPLETED, "Task completed",
                    actor + " completed \"" + t.title + "\"", "/collaborations/" + c.id);
        }
        collaborationRepository.save(c); // bumps updatedAt so active workspaces float to the top
        return toResponse(List.of(t), Map.of(c.id, c)).get(0);
    }

    public void delete(String userId, String taskId) {
        Task t = tasks.findById(taskId).orElseThrow(() -> ApiException.notFound("Task not found"));
        Collaboration c = collaborations.requireMember(t.collaborationId, userId);
        if (!t.createdBy.equals(userId) && !c.ownerId.equals(userId)) {
            throw ApiException.forbidden("Only the creator or the workspace owner can delete a task");
        }
        tasks.delete(t);
    }

    /** Open tasks assigned to the student, soonest deadline first, for the dashboard. */
    public List<TaskResponse> upcomingFor(String userId, int limit) {
        List<Task> open = tasks.findByAssigneeIdAndStatusNotOrderByDeadlineAsc(userId, TaskStatus.COMPLETED);
        List<Task> sorted = open.stream()
                .sorted(java.util.Comparator.comparing((Task t) -> t.deadline, java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())))
                .limit(limit).toList();
        Map<String, Collaboration> byId = new HashMap<>();
        collaborationRepository.findAllById(sorted.stream().map(t -> t.collaborationId).distinct().toList())
                .forEach(c -> byId.put(c.id, c));
        return toResponse(sorted, byId);
    }

    private String validAssignee(Collaboration c, String assigneeId) {
        if (assigneeId == null || assigneeId.isBlank()) {
            return null;
        }
        if (!c.memberIds.contains(assigneeId)) {
            throw ApiException.badRequest("Tasks can only be assigned to members of this workspace");
        }
        return assigneeId;
    }

    private List<TaskResponse> toResponse(List<Task> list, Map<String, Collaboration> byId) {
        Map<String, StudentCard> cards = mapper.cards(list.stream().map(t -> t.assigneeId).toList());
        return list.stream().map(t -> new TaskResponse(t.id, t.collaborationId,
                byId.containsKey(t.collaborationId) ? byId.get(t.collaborationId).title : null, t.title, t.description,
                t.assigneeId == null ? null : cards.get(t.assigneeId), t.status, t.deadline, t.completedAt,
                t.createdAt)).toList();
    }
}
