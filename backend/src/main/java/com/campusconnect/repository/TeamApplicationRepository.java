package com.campusconnect.repository;

import com.campusconnect.model.TeamApplication;
import java.util.*;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface TeamApplicationRepository extends MongoRepository<TeamApplication, String> {
    List<TeamApplication> findByTeamIdOrderByCreatedAtDesc(String teamId);
    List<TeamApplication> findByApplicantIdOrderByCreatedAtDesc(String applicantId);
    Optional<TeamApplication> findByTeamIdAndApplicantId(String teamId, String applicantId);
    void deleteByTeamId(String teamId);
}

