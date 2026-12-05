package com.campusconnect.model;

import com.campusconnect.enums.RequestDirection;
import com.campusconnect.enums.RequestStatus;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

@Document(collection = "collaboration_requests")
@CompoundIndex(name = "receiver_status", def = "{'receiverId': 1, 'status': 1, 'createdAt': -1}")
@CompoundIndex(name = "sender_status", def = "{'senderId': 1, 'status': 1, 'createdAt': -1}")
public class CollaborationRequest extends BaseDocument {
    @Field(targetType = FieldType.OBJECT_ID)
    public String senderId;
    @Field(targetType = FieldType.OBJECT_ID)
    public String receiverId;
    @Field(targetType = FieldType.OBJECT_ID)
    public String helpRequestId;
    /** OFFER: sender offers help to the receiver's post. INVITE: post owner invites the receiver. */
    public RequestDirection direction = RequestDirection.OFFER;
    public String message;
    /** Used as the workspace title when the request is not tied to a help request. */
    public String projectTitle;
    public List<String> skills = new ArrayList<>();
    public RequestStatus status = RequestStatus.PENDING;
    @Field(targetType = FieldType.OBJECT_ID)
    public String collaborationId;

    /**
     * sender|receiver|helpRequest while the request is PENDING or ACCEPTED, otherwise null.
     * The sparse unique index makes a duplicate impossible even if two clicks race.
     */
    @Indexed(unique = true, sparse = true)
    public String dedupeKey;
}
