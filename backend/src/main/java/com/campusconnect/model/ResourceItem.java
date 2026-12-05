package com.campusconnect.model;

import com.campusconnect.enums.ResourceType;
import java.time.Instant;

/** A link, file or progress update shared inside a workspace. */
public class ResourceItem {
    public String id;
    public ResourceType type;
    public String title;
    public String url;
    public String note;
    public String addedBy;
    public String addedByName;
    public Instant addedAt;
}
