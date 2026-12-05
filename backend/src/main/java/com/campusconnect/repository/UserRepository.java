package com.campusconnect.repository;

import com.campusconnect.model.User;
import java.util.*;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface UserRepository extends MongoRepository<User, String> {
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByClerkId(String clerkId);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByCollegeIgnoreCaseAndRollNumberIgnoreCase(String college, String rollNumber);
    long countByRole(com.campusconnect.enums.Role role);
    long countByStatus(com.campusconnect.enums.AccountStatus status);
}

