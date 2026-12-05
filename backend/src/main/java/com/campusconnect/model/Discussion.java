package com.campusconnect.model;

import java.util.ArrayList;
import java.util.List;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

@Document(collection = "discussions")
@CompoundIndex(name = "category_created", def = "{'category': 1, 'createdAt': -1}")
public class Discussion extends BaseDocument {
    @Field(targetType = FieldType.OBJECT_ID)
    public String authorId;
    public String authorName;
    public String title;
    public String content;
    public String category;
    public List<String> tags = new ArrayList<>();
    public List<String> resourceLinks = new ArrayList<>();
    public List<String> likedBy = new ArrayList<>();
    public int likeCount;
    public int commentCount;
}
