package com.campusconnect.model;

import com.campusconnect.enums.SkillType;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/** Skill / interest categories and discussion categories, both managed by admins. */
@Document(collection = "skills")
@CompoundIndex(name = "name_type_unique", def = "{'name': 1, 'type': 1}", unique = true)
public class Skill extends BaseDocument {
    public String name;
    public SkillType type;
    public boolean active = true;
}
