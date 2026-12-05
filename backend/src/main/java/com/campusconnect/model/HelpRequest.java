package com.campusconnect.model;

import com.campusconnect.enums.AssistanceType;
import com.campusconnect.enums.CollaborationType;
import com.campusconnect.enums.Difficulty;
import com.campusconnect.enums.HelpRequestStatus;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

@Document(collection = "help_requests")
@CompoundIndex(name = "status_created", def = "{'status': 1, 'createdAt': -1}")
@CompoundIndex(name = "category_status", def = "{'category': 1, 'status': 1}")
@CompoundIndex(name = "skills_status", def = "{'requiredSkills': 1, 'status': 1}")
public class HelpRequest extends BaseDocument {
    @Field(targetType = FieldType.OBJECT_ID)
    public String ownerId;
    public String title;
    public String description;
    public String category;
    public List<String> requiredSkills = new ArrayList<>();
    public Difficulty difficulty = Difficulty.BEGINNER;
    public AssistanceType assistanceType;
    public String projectDescription;
    public LocalDate expectedCompletionDate;
    public List<String> links = new ArrayList<>();
    public List<String> attachments = new ArrayList<>();
    public CollaborationType collaborationType = CollaborationType.INDIVIDUAL;
    public int collaboratorsNeeded = 1;
    public HelpRequestStatus status = HelpRequestStatus.OPEN;
    @Field(targetType = FieldType.OBJECT_ID)
    public String collaborationId;
}
