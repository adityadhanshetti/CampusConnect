package com.campusconnect.model;

import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

@Document(collection = "comments")
@CompoundIndex(name = "discussion_created", def = "{'discussionId': 1, 'createdAt': 1}")
public class Comment extends BaseDocument {
    @Field(targetType = FieldType.OBJECT_ID)
    public String discussionId;
    /** Null for a top-level comment, otherwise the comment this one replies to. */
    @Field(targetType = FieldType.OBJECT_ID)
    public String parentId;
    @Field(targetType = FieldType.OBJECT_ID)
    public String authorId;
    public String authorName;
    public String content;
}
