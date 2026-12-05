package com.campusconnect.model;

import java.time.Instant;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;

/**
 * Common fields for every MongoDB document: the ObjectId (kept as a hex String in Java)
 * plus created/updated timestamps filled automatically by Spring Data auditing.
 * Model fields are public on purpose: documents are never sent to the client directly,
 * DTOs are used for that.
 */
public abstract class BaseDocument {
    @Id
    public String id;
    @CreatedDate
    public Instant createdAt;
    @LastModifiedDate
    public Instant updatedAt;
}
