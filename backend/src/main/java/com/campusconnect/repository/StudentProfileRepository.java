package com.campusconnect.repository;

import com.campusconnect.model.StudentProfile;
import java.util.*;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface StudentProfileRepository extends MongoRepository<StudentProfile, String> {
    Optional<StudentProfile> findByUserId(String userId);
    List<StudentProfile> findByUserIdIn(Collection<String> userIds);
    List<StudentProfile> findByMentorTrue();
    long countByMentorTrue();
    void deleteByUserId(String userId);
}

