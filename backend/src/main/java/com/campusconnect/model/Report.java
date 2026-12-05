package com.campusconnect.model;

import com.campusconnect.enums.ReportStatus;
import com.campusconnect.enums.ReportTargetType;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

@Document(collection = "reports")
@CompoundIndex(name = "status_created", def = "{'status': 1, 'createdAt': -1}")
@CompoundIndex(name = "reporter_target_unique", def = "{'reporterId': 1, 'targetType': 1, 'targetId': 1}", unique = true)
public class Report extends BaseDocument {
    @Field(targetType = FieldType.OBJECT_ID)
    public String reporterId;
    public ReportTargetType targetType;
    @Field(targetType = FieldType.OBJECT_ID)
    public String targetId;
    public String reason;
    public String details;
    public ReportStatus status = ReportStatus.OPEN;
    public String resolutionNote;
    @Field(targetType = FieldType.OBJECT_ID)
    public String resolvedBy;
}
