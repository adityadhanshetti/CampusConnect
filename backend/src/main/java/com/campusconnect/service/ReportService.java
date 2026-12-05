package com.campusconnect.service;

import com.campusconnect.dto.MiscDtos.ReportRequest;
import com.campusconnect.dto.MiscDtos.ReportResolveRequest;
import com.campusconnect.dto.MiscDtos.ReportResponse;
import com.campusconnect.enums.ReportStatus;
import com.campusconnect.enums.ReportTargetType;
import com.campusconnect.exception.ApiException;
import com.campusconnect.mapper.DtoMapper;
import com.campusconnect.model.Comment;
import com.campusconnect.model.Discussion;
import com.campusconnect.model.HelpRequest;
import com.campusconnect.model.Report;
import com.campusconnect.model.TeamRequirement;
import com.campusconnect.model.User;
import com.campusconnect.repository.CommentRepository;
import com.campusconnect.repository.DiscussionRepository;
import com.campusconnect.repository.HelpRequestRepository;
import com.campusconnect.repository.ReportRepository;
import com.campusconnect.repository.TeamRequirementRepository;
import com.campusconnect.repository.UserRepository;
import com.campusconnect.util.PageResponse;
import com.campusconnect.util.TextUtil;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

@Service
public class ReportService {

    private final ReportRepository reports;
    private final HelpRequestRepository helpRequests;
    private final DiscussionRepository discussions;
    private final CommentRepository comments;
    private final TeamRequirementRepository teams;
    private final UserRepository users;
    private final DtoMapper mapper;
    private final HelpRequestService helpRequestService;
    private final DiscussionService discussionService;
    private final TeamService teamService;
    private final AdminService adminService;

    public ReportService(ReportRepository reports, HelpRequestRepository helpRequests, DiscussionRepository discussions,
                         CommentRepository comments, TeamRequirementRepository teams, UserRepository users,
                         DtoMapper mapper, HelpRequestService helpRequestService, DiscussionService discussionService,
                         TeamService teamService, AdminService adminService) {
        this.reports = reports;
        this.helpRequests = helpRequests;
        this.discussions = discussions;
        this.comments = comments;
        this.teams = teams;
        this.users = users;
        this.mapper = mapper;
        this.helpRequestService = helpRequestService;
        this.discussionService = discussionService;
        this.teamService = teamService;
        this.adminService = adminService;
    }

    public void create(String reporterId, ReportRequest req) {
        if (preview(req.targetType(), req.targetId()) == null) {
            throw ApiException.notFound("The reported content no longer exists");
        }
        if (req.targetType() == ReportTargetType.USER && req.targetId().equals(reporterId)) {
            throw ApiException.badRequest("You cannot report yourself");
        }
        if (reports.existsByReporterIdAndTargetTypeAndTargetId(reporterId, req.targetType(), req.targetId())) {
            throw ApiException.conflict("You already reported this. Our moderators will take a look.");
        }
        Report r = new Report();
        r.reporterId = reporterId;
        r.targetType = req.targetType();
        r.targetId = req.targetId();
        r.reason = TextUtil.clean(req.reason());
        r.details = TextUtil.clean(req.details());
        try {
            reports.save(r);
        } catch (DuplicateKeyException ex) {
            throw ApiException.conflict("You already reported this. Our moderators will take a look.");
        }
    }

    public PageResponse<ReportResponse> list(ReportStatus status, int page, int size) {
        PageRequest pr = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50), Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Report> result = status == null ? reports.findAll(pr) : reports.findByStatus(status, pr);
        var reporters = mapper.cards(result.getContent().stream().map(r -> r.reporterId).toList());
        return PageResponse.from(result, r -> new ReportResponse(r.id, reporters.get(r.reporterId), r.targetType,
                r.targetId, preview(r.targetType, r.targetId), r.reason, r.details, r.status, r.resolutionNote, r.createdAt));
    }

    public void resolve(String adminId, String reportId, ReportResolveRequest req) {
        Report r = reports.findById(reportId).orElseThrow(() -> ApiException.notFound("Report not found"));
        if (req.status() == ReportStatus.OPEN) {
            throw ApiException.badRequest("Choose resolved or dismissed");
        }
        if (req.removeContent()) {
            removeTarget(adminId, r);
        }
        r.status = req.status();
        r.resolutionNote = TextUtil.clean(req.note());
        r.resolvedBy = adminId;
        reports.save(r);
    }

    private void removeTarget(String adminId, Report r) {
        switch (r.targetType) {
            case HELP_REQUEST -> {
                if (helpRequests.existsById(r.targetId)) helpRequestService.delete(adminId, r.targetId, true);
            }
            case DISCUSSION -> {
                if (discussions.existsById(r.targetId)) discussionService.delete(adminId, r.targetId, true);
            }
            case COMMENT -> {
                if (comments.existsById(r.targetId)) discussionService.deleteComment(adminId, r.targetId, true);
            }
            case TEAM_REQUIREMENT -> {
                if (teams.existsById(r.targetId)) teamService.delete(adminId, r.targetId, true);
            }
            case USER -> adminService.setStatus(adminId, r.targetId, com.campusconnect.enums.AccountStatus.SUSPENDED);
        }
    }

    /** Short description of the reported item for the moderation queue, or null when it no longer exists. */
    private String preview(ReportTargetType type, String id) {
        return switch (type) {
            case HELP_REQUEST -> helpRequests.findById(id).map((HelpRequest h) -> h.title).orElse(null);
            case DISCUSSION -> discussions.findById(id).map((Discussion d) -> d.title).orElse(null);
            case COMMENT -> comments.findById(id).map((Comment c) -> shorten(c.content)).orElse(null);
            case TEAM_REQUIREMENT -> teams.findById(id).map((TeamRequirement t) -> t.projectName).orElse(null);
            case USER -> users.findById(id).map((User u) -> u.fullName).orElse(null);
        };
    }

    private static String shorten(String s) {
        return s == null ? "" : (s.length() > 120 ? s.substring(0, 120) + "..." : s);
    }
}
