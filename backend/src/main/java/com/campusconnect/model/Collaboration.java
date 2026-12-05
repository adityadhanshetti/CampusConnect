package com.campusconnect.model;

import com.campusconnect.enums.CollaborationStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

/** A private workspace created when a collaboration request is accepted. */
@Document(collection = "collaborations")
@CompoundIndex(name = "member_status", def = "{'memberIds': 1, 'status': 1}")
public class Collaboration extends BaseDocument {
    public String title;
    public String description;
    @Field(targetType = FieldType.OBJECT_ID)
    public String helpRequestId;
    @Field(targetType = FieldType.OBJECT_ID)
    public String ownerId;
    public List<String> memberIds = new ArrayList<>();
    public int memberLimit = 2;
    public List<String> requiredSkills = new ArrayList<>();
    public LocalDate startDate;
    public LocalDate deadline;
    public CollaborationStatus status = CollaborationStatus.ACTIVE;
    public Instant completedAt;
    public String repoUrl;
    // Milestones and shared resources are small and always read together with the workspace
    public List<Milestone> milestones = new ArrayList<>();
    public List<ResourceItem> resources = new ArrayList<>();
}
