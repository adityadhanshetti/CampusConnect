package com.campusconnect.model;

import com.campusconnect.enums.TaskStatus;
import java.time.Instant;
import java.time.LocalDate;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

@Document(collection = "tasks")
@CompoundIndex(name = "collab_status", def = "{'collaborationId': 1, 'status': 1}")
@CompoundIndex(name = "assignee_status", def = "{'assigneeId': 1, 'status': 1, 'deadline': 1}")
public class Task extends BaseDocument {
    @Field(targetType = FieldType.OBJECT_ID)
    public String collaborationId;
    public String title;
    public String description;
    @Field(targetType = FieldType.OBJECT_ID)
    public String assigneeId;
    @Field(targetType = FieldType.OBJECT_ID)
    public String createdBy;
    public TaskStatus status = TaskStatus.TODO;
    public LocalDate deadline;
    public Instant completedAt;
}
