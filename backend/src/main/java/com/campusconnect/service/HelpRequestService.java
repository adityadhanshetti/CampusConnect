package com.campusconnect.service;

import com.campusconnect.dto.HelpRequestDtos.*;
import com.campusconnect.dto.ProfileDtos.StudentCard;
import com.campusconnect.enums.CollaborationType;
import com.campusconnect.enums.HelpRequestStatus;
import com.campusconnect.enums.RequestStatus;
import com.campusconnect.exception.ApiException;
import com.campusconnect.mapper.DtoMapper;
import com.campusconnect.model.CollaborationRequest;
import com.campusconnect.model.HelpRequest;
import com.campusconnect.model.StudentProfile;
import com.campusconnect.repository.CollaborationRepository;
import com.campusconnect.repository.CollaborationRequestRepository;
import com.campusconnect.repository.HelpRequestRepository;
import com.campusconnect.repository.StudentProfileRepository;
import com.campusconnect.util.PageResponse;
import com.campusconnect.util.Queries;
import com.campusconnect.util.TextUtil;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

@Service
public class HelpRequestService {

    private final HelpRequestRepository repository;
    private final StudentProfileRepository profiles;
    private final CollaborationRequestRepository requests;
    private final CollaborationRepository collaborations;
    private final DtoMapper mapper;
    private final MongoTemplate mongo;

    public HelpRequestService(HelpRequestRepository repository, StudentProfileRepository profiles,
                              CollaborationRequestRepository requests, CollaborationRepository collaborations,
                              DtoMapper mapper, MongoTemplate mongo) {
        this.repository = repository;
        this.profiles = profiles;
        this.requests = requests;
        this.collaborations = collaborations;
        this.mapper = mapper;
        this.mongo = mongo;
    }

    public HelpRequestResponse create(String userId, HelpRequestRequest req) {
        HelpRequest h = new HelpRequest();
        h.ownerId = userId;
        apply(h, req);
        return one(repository.save(h), userId);
    }

    public HelpRequestResponse update(String userId, String id, HelpRequestRequest req) {
        HelpRequest h = require(id);
        assertOwner(h, userId);
        if (h.status == HelpRequestStatus.CLOSED) {
            throw ApiException.badRequest("A closed request cannot be edited");
        }
        apply(h, req);
        return one(repository.save(h), userId);
    }

    /** Owners may delete their own request. Admins may remove spam. A request with a live workspace must be closed instead. */
    public void delete(String userId, String id, boolean asAdmin) {
        HelpRequest h = require(id);
        if (!asAdmin) {
            assertOwner(h, userId);
        }
        if (!asAdmin && collaborations.findByHelpRequestId(id).isPresent()) {
            throw ApiException.conflict("This request already has a workspace. Close it instead of deleting it.");
        }
        for (CollaborationRequest r : requests.findByHelpRequestId(id)) {
            if (r.status == RequestStatus.PENDING) {
                r.status = RequestStatus.CANCELLED;
                r.dedupeKey = null;
                requests.save(r);
            }
        }
        repository.delete(h);
    }

    public HelpRequestResponse close(String userId, String id) {
        HelpRequest h = require(id);
        assertOwner(h, userId);
        h.status = HelpRequestStatus.CLOSED;
        repository.save(h);
        for (CollaborationRequest r : requests.findByHelpRequestId(id)) {
            if (r.status == RequestStatus.PENDING) {
                r.status = RequestStatus.CANCELLED;
                r.dedupeKey = null;
                requests.save(r);
            }
        }
        return one(h, userId);
    }

    public HelpRequestResponse get(String viewerId, String id) {
        return one(require(id), viewerId);
    }

    public PageResponse<HelpRequestResponse> list(String viewerId, String q, String category, String skills,
                                                  String status, boolean mine, boolean savedOnly, String sort,
                                                  int page, int size) {
        List<Criteria> filters = new ArrayList<>();
        if (mine) {
            filters.add(Criteria.where("ownerId").is(new org.bson.types.ObjectId(viewerId)));
        }
        if (savedOnly) {
            Set<String> saved = new HashSet<>(profiles.findByUserId(viewerId).map(p -> p.savedHelpRequestIds).orElse(List.of()));
            filters.add(Criteria.where("_id").in(saved.stream().map(org.bson.types.ObjectId::new).toList()));
        }
        if (status == null || status.isBlank()) {
            if (!mine && !savedOnly) {
                filters.add(Criteria.where("status").in(HelpRequestStatus.OPEN, HelpRequestStatus.IN_PROGRESS));
            }
        } else if (!"ALL".equalsIgnoreCase(status)) {
            filters.add(Criteria.where("status").is(HelpRequestStatus.valueOf(status.toUpperCase())));
        }
        if (category != null && !category.isBlank()) {
            filters.add(Criteria.where("category").regex(Queries.exact(category)));
        }
        List<String> skillList = Queries.splitCsv(skills);
        if (!skillList.isEmpty()) {
            filters.add(Criteria.where("requiredSkills").in(Queries.exactAll(skillList)));
        }
        if (q != null && !q.isBlank()) {
            Pattern p = Queries.contains(q);
            filters.add(new Criteria().orOperator(Criteria.where("title").regex(p), Criteria.where("description").regex(p),
                    Criteria.where("requiredSkills").regex(p), Criteria.where("category").regex(p)));
        }
        Query query = filters.isEmpty() ? new Query() : new Query(new Criteria().andOperator(filters.toArray(new Criteria[0])));
        int safeSize = Queries.clampSize(size);
        int safePage = Math.max(page, 0);

        if ("relevance".equalsIgnoreCase(sort)) {
            // Relevance depends on the viewer's own skills, so rank in memory over a capped candidate set.
            List<HelpRequest> all = mongo.find(query.with(Sort.by(Sort.Direction.DESC, "createdAt")).limit(500), HelpRequest.class);
            Map<String, Integer> relevance = relevanceMap(all, viewerId);
            all.sort(Comparator.comparingInt((HelpRequest h) -> relevance.getOrDefault(h.id, 0)).reversed());
            int from = Math.min(safePage * safeSize, all.size());
            int to = Math.min(from + safeSize, all.size());
            return PageResponse.of(many(all.subList(from, to), viewerId, relevance), safePage, safeSize, all.size());
        }
        long total = mongo.count(query, HelpRequest.class);
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"));
        List<HelpRequest> found = mongo.find(query.with(pageable), HelpRequest.class);
        return PageResponse.of(many(found, viewerId, relevanceMap(found, viewerId)), safePage, safeSize, total);
    }

    /** Adds the post to the viewer's bookmarks, or removes it when it is already saved. */
    public boolean toggleSave(String viewerId, String id) {
        require(id);
        StudentProfile p = profiles.findByUserId(viewerId).orElseThrow(() -> ApiException.notFound("Profile not found"));
        boolean nowSaved;
        if (p.savedHelpRequestIds.contains(id)) {
            p.savedHelpRequestIds.remove(id);
            nowSaved = false;
        } else {
            p.savedHelpRequestIds.add(id);
            nowSaved = true;
        }
        profiles.save(p);
        return nowSaved;
    }

    public HelpRequest require(String id) {
        return repository.findById(id).orElseThrow(() -> ApiException.notFound("Help request not found"));
    }

    // ---------- helpers ----------

    private void apply(HelpRequest h, HelpRequestRequest req) {
        h.title = TextUtil.clean(req.title());
        h.description = TextUtil.clean(req.description());
        h.category = TextUtil.clean(req.category());
        h.requiredSkills = TextUtil.cleanList(req.requiredSkills());
        if (h.requiredSkills.isEmpty()) {
            throw ApiException.badRequest("Add at least one required skill");
        }
        h.difficulty = req.difficulty();
        h.assistanceType = req.assistanceType();
        h.projectDescription = TextUtil.clean(req.projectDescription());
        h.expectedCompletionDate = req.expectedCompletionDate();
        h.links = TextUtil.safeUrls(req.links());
        h.attachments = TextUtil.safeUrls(req.attachments());
        h.collaborationType = req.collaborationType();
        h.collaboratorsNeeded = req.collaborationType() == CollaborationType.INDIVIDUAL ? 1 : Math.max(2, req.collaboratorsNeeded());
    }

    private void assertOwner(HelpRequest h, String userId) {
        if (!h.ownerId.equals(userId)) {
            throw ApiException.forbidden("Only the author can change this request");
        }
    }

    private HelpRequestResponse one(HelpRequest h, String viewerId) {
        return many(List.of(h), viewerId, relevanceMap(List.of(h), viewerId)).get(0);
    }

    /** Share of the post's required skills that the viewer already has, 0 to 100. */
    private Map<String, Integer> relevanceMap(List<HelpRequest> list, String viewerId) {
        Map<String, Integer> out = new HashMap<>();
        StudentProfile me = profiles.findByUserId(viewerId).orElse(null);
        if (me == null) {
            return out;
        }
        Set<String> mine = new HashSet<>();
        me.skills.forEach(s -> mine.add(s.toLowerCase()));
        me.technologies.forEach(s -> mine.add(s.toLowerCase()));
        for (HelpRequest h : list) {
            if (h.ownerId.equals(viewerId) || h.requiredSkills.isEmpty()) {
                continue;
            }
            long hit = h.requiredSkills.stream().filter(s -> mine.contains(s.toLowerCase())).count();
            out.put(h.id, (int) Math.round(100.0 * hit / h.requiredSkills.size()));
        }
        return out;
    }

    private List<HelpRequestResponse> many(List<HelpRequest> list, String viewerId, Map<String, Integer> relevance) {
        Map<String, StudentCard> owners = mapper.cards(list.stream().map(h -> h.ownerId).toList());
        Set<String> saved = new HashSet<>(profiles.findByUserId(viewerId).map(p -> p.savedHelpRequestIds).orElse(List.of()));
        Map<String, RequestStatus> mine = new HashMap<>();
        if (!list.isEmpty()) {
            requests.findBySenderIdAndHelpRequestIdIn(viewerId, list.stream().map(h -> h.id).toList())
                    .forEach(r -> mine.merge(r.helpRequestId, r.status, (a, b) -> priority(a) >= priority(b) ? a : b));
        }
        List<HelpRequestResponse> out = new ArrayList<>();
        for (HelpRequest h : list) {
            long pending = h.ownerId.equals(viewerId) ? requests.countByHelpRequestIdAndStatus(h.id, RequestStatus.PENDING) : 0;
            out.add(new HelpRequestResponse(h.id, h.title, h.description, h.category, h.requiredSkills, h.difficulty,
                    h.assistanceType, h.projectDescription, h.expectedCompletionDate, h.links, h.attachments,
                    h.collaborationType, h.collaboratorsNeeded, h.status, h.collaborationId, h.createdAt,
                    owners.get(h.ownerId), saved.contains(h.id), mine.get(h.id), relevance.get(h.id), pending));
        }
        return out;
    }

    private static int priority(RequestStatus s) {
        return switch (s) {
            case ACCEPTED, COMPLETED -> 3;
            case PENDING -> 2;
            default -> 1;
        };
    }
}
