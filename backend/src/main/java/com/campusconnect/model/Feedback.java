package com.campusconnect.model;

import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

@Document(collection = "feedback")
@CompoundIndex(name = "one_review_per_pair", def = "{'collaborationId': 1, 'reviewerId': 1, 'revieweeId': 1}", unique = true)
@CompoundIndex(name = "reviewee_created", def = "{'revieweeId': 1, 'createdAt': -1}")
public class Feedback extends BaseDocument {
    @Field(targetType = FieldType.OBJECT_ID)
    public String collaborationId;
    @Field(targetType = FieldType.OBJECT_ID)
    public String reviewerId;
    @Field(targetType = FieldType.OBJECT_ID)
    public String revieweeId;
    public int overall;
    public int technical;
    public int communication;
    public int teamwork;
    public String review;
}
