package com.campusconnect.repository;

import com.campusconnect.model.Report;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface ReportRepository extends MongoRepository<Report, String> {
    Page<Report> findByStatus(com.campusconnect.enums.ReportStatus status, Pageable pageable);
    long countByStatus(com.campusconnect.enums.ReportStatus status);
    boolean existsByReporterIdAndTargetTypeAndTargetId(String reporterId, com.campusconnect.enums.ReportTargetType t, String targetId);
}

