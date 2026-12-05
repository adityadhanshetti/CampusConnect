package com.campusconnect.model;

import com.campusconnect.enums.MentorshipStatus;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

@Document(collection = "mentorship_requests")
@CompoundIndex(name = "mentor_status", def = "{'mentorId': 1, 'status': 1, 'createdAt': -1}")
@CompoundIndex(name = "mentee_status", def = "{'menteeId': 1, 'status': 1, 'createdAt': -1}")
public class MentorshipRequest extends BaseDocument {
    @Field(targetType = FieldType.OBJECT_ID)
    public String menteeId;
    @Field(targetType = FieldType.OBJECT_ID)
    public String mentorId;
    public String topic;
    public String message;
    public MentorshipStatus status = MentorshipStatus.PENDING;
    public String responseNote;
    // Feedback the mentee leaves once the mentorship is completed
    public Integer rating;
    public String review;

    /** mentee|mentor while PENDING or ACCEPTED, otherwise null (sparse unique index). */
    @Indexed(unique = true, sparse = true)
    public String dedupeKey;
}
