package com.campusconnect.repository;

import com.campusconnect.model.TeamRequirement;
import java.util.*;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface TeamRequirementRepository extends MongoRepository<TeamRequirement, String> {
    List<TeamRequirement> findByLeaderIdOrderByCreatedAtDesc(String leaderId);
    List<TeamRequirement> findByMemberIdsOrderByCreatedAtDesc(String memberId);
}

