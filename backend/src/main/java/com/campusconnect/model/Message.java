package com.campusconnect.model;

import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

@Document(collection = "messages")
@CompoundIndex(name = "collab_created", def = "{'collaborationId': 1, 'createdAt': -1}")
public class Message extends BaseDocument {
    @Field(targetType = FieldType.OBJECT_ID)
    public String collaborationId;
    @Field(targetType = FieldType.OBJECT_ID)
    public String senderId;
    public String senderName;
    public String content;
}
