package com.campusconnect.model;

import com.campusconnect.enums.ApplicationStatus;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

@Document(collection = "team_applications")
@CompoundIndex(name = "team_applicant_unique", def = "{'teamId': 1, 'applicantId': 1}", unique = true)
public class TeamApplication extends BaseDocument {
    @Field(targetType = FieldType.OBJECT_ID)
    public String teamId;
    @Field(targetType = FieldType.OBJECT_ID)
    public String applicantId;
    public String roleTitle;
    public String message;
    public ApplicationStatus status = ApplicationStatus.PENDING;
}
