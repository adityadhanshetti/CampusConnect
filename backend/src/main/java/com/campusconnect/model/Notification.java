package com.campusconnect.model;

import com.campusconnect.enums.NotificationType;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

@Document(collection = "notifications")
@CompoundIndex(name = "user_read_created", def = "{'userId': 1, 'read': 1, 'createdAt': -1}")
public class Notification extends BaseDocument {
    @Field(targetType = FieldType.OBJECT_ID)
    public String userId;
    public NotificationType type;
    public String title;
    public String message;
    /** Front-end route to open when the notification is clicked. */
    public String link;
    public boolean read;
}
