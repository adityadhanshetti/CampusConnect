package com.campusconnect.model;

import com.campusconnect.enums.TeamStatus;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

@Document(collection = "team_requirements")
@CompoundIndex(name = "status_created", def = "{'status': 1, 'createdAt': -1}")
public class TeamRequirement extends BaseDocument {
    @Field(targetType = FieldType.OBJECT_ID)
    public String leaderId;
    public String projectName;
    public String description;
    /** Optional: hackathon or competition the team is formed for. */
    public String eventName;
    public List<RoleSlot> roles = new ArrayList<>();
    public List<String> requiredSkills = new ArrayList<>();
    public int teamSize;
    public LocalDate deadline;
    public List<String> memberIds = new ArrayList<>();
    public TeamStatus status = TeamStatus.OPEN;
}
