package com.campusconnect.repository;

import com.campusconnect.model.Skill;
import java.util.*;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface SkillRepository extends MongoRepository<Skill, String> {
    List<Skill> findByTypeOrderByNameAsc(com.campusconnect.enums.SkillType type);
    List<Skill> findByActiveTrueOrderByTypeAscNameAsc();
    boolean existsByNameIgnoreCaseAndType(String name, com.campusconnect.enums.SkillType type);
}

