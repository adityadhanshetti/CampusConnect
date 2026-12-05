package com.campusconnect.service;

import com.campusconnect.dto.CommunityDtos.*;
import com.campusconnect.dto.ProfileDtos.StudentCard;
import com.campusconnect.enums.NotificationType;
import com.campusconnect.enums.SkillType;
import com.campusconnect.exception.ApiException;
import com.campusconnect.mapper.DtoMapper;
import com.campusconnect.model.Comment;
import com.campusconnect.model.Discussion;
import com.campusconnect.repository.CommentRepository;
import com.campusconnect.repository.DiscussionRepository;
import com.campusconnect.repository.SkillRepository;
import com.campusconnect.util.PageResponse;
import com.campusconnect.util.Queries;
import com.campusconnect.util.TextUtil;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

@Service
public class DiscussionService {

    private final DiscussionRepository discussions;
    private final CommentRepository comments;
    private final SkillRepository skills;
    private final DtoMapper mapper;
    private final MongoTemplate mongo;
    private final NotificationService notifications;

    public DiscussionService(DiscussionRepository discussions, CommentRepository comments, SkillRepository skills,
                             DtoMapper mapper, MongoTemplate mongo, NotificationService notifications) {
        this.discussions = discussions;
        this.comments = comments;
        this.skills = skills;
        this.mapper = mapper;
        this.mongo = mongo;
        this.notifications = notifications;
    }

    public DiscussionResponse create(String userId, DiscussionRequest req) {
        String category = TextUtil.clean(req.category());
        boolean known = skills.findByTypeOrderByNameAsc(SkillType.DISCUSSION_CATEGORY).stream()
                .anyMatch(s -> s.active && s.name.equalsIgnoreCase(category));
        if (!known) {
            throw ApiException.badRequest("Choose one of the available discussion categories");
        }
        Discussion d = new Discussion();
        d.authorId = userId;
        d.authorName = mapper.card(userId).fullName();
        d.title = TextUtil.clean(req.title());
        d.content = TextUtil.clean(req.content());
        d.category = category;
        d.tags = TextUtil.cleanList(req.tags());
        d.resourceLinks = TextUtil.safeUrls(req.resourceLinks());
        return toResponse(List.of(discussions.save(d)), userId).get(0);
    }

    public PageResponse<DiscussionResponse> list(String viewerId, String q, String category, String sort, boolean mine,
                                                 int page, int size) {
        List<Criteria> filters = new ArrayList<>();
        if (category != null && !category.isBlank()) {
            filters.add(Criteria.where("category").regex(Queries.exact(category)));
        }
        if (mine) {
            filters.add(Criteria.where("authorId").is(new org.bson.types.ObjectId(viewerId)));
        }
        if (q != null && !q.isBlank()) {
            Pattern p = Queries.contains(q);
            filters.add(new Criteria().orOperator(Criteria.where("title").regex(p), Criteria.where("content").regex(p),
                    Criteria.where("tags").regex(p)));
        }
        Query query = filters.isEmpty() ? new Query() : new Query(new Criteria().andOperator(filters.toArray(new Criteria[0])));
        long total = mongo.count(query, Discussion.class);
        Sort order = "popular".equalsIgnoreCase(sort)
                ? Sort.by(Sort.Direction.DESC, "likeCount").and(Sort.by(Sort.Direction.DESC, "createdAt"))
                : Sort.by(Sort.Direction.DESC, "createdAt");
        Pageable pageable = PageRequest.of(Math.max(page, 0), Queries.clampSize(size), order);
        List<Discussion> found = mongo.find(query.with(pageable), Discussion.class);
        return PageResponse.of(toResponse(found, viewerId), pageable.getPageNumber(), pageable.getPageSize(), total);
    }

    public DiscussionResponse get(String viewerId, String id) {
        return toResponse(List.of(require(id)), viewerId).get(0);
    }

    public void delete(String userId, String id, boolean asAdmin) {
        Discussion d = require(id);
        if (!asAdmin && !d.authorId.equals(userId)) {
            throw ApiException.forbidden("Only the author can delete this discussion");
        }
        comments.deleteByDiscussionId(id);
        discussions.delete(d);
    }

    /** Likes or unlikes. Each student counts once, enforced atomically in the database. */
    public DiscussionResponse toggleLike(String userId, String id) {
        require(id);
        long liked = mongo.updateFirst(
                Query.query(Criteria.where("_id").is(id).and("likedBy").ne(userId)),
                new Update().addToSet("likedBy", userId).inc("likeCount", 1), Discussion.class).getModifiedCount();
        if (liked == 0) {
            mongo.updateFirst(Query.query(Criteria.where("_id").is(id).and("likedBy").is(userId)),
                    new Update().pull("likedBy", userId).inc("likeCount", -1), Discussion.class);
        }
        return get(userId, id);
    }

    public CommentResponse addComment(String userId, String discussionId, CommentRequest req) {
        Discussion d = require(discussionId);
        Comment parent = null;
        if (req.parentId() != null && !req.parentId().isBlank()) {
            parent = comments.findById(req.parentId()).orElseThrow(() -> ApiException.notFound("Comment not found"));
            if (!parent.discussionId.equals(discussionId)) {
                throw ApiException.badRequest("That comment belongs to another discussion");
            }
        }
        Comment c = new Comment();
        c.discussionId = discussionId;
        c.parentId = parent == null ? null : parent.id;
        c.authorId = userId;
        c.authorName = mapper.card(userId).fullName();
        c.content = TextUtil.clean(req.content());
        if (c.content == null || c.content.isBlank()) {
            throw ApiException.badRequest("Write something first");
        }
        c = comments.save(c);
        mongo.updateFirst(Query.query(Criteria.where("_id").is(discussionId)), new Update().inc("commentCount", 1), Discussion.class);

        String link = "/community/" + discussionId;
        if (!d.authorId.equals(userId)) {
            notifications.notify(d.authorId, NotificationType.NEW_COMMENT, "New comment",
                    c.authorName + " commented on \"" + d.title + "\"", link);
        }
        if (parent != null && !parent.authorId.equals(userId) && !parent.authorId.equals(d.authorId)) {
            notifications.notify(parent.authorId, NotificationType.NEW_COMMENT, "New reply",
                    c.authorName + " replied to your comment", link);
        }
        return toComment(c, mapper.card(userId));
    }

    public List<CommentResponse> listComments(String discussionId) {
        require(discussionId);
        List<Comment> all = comments.findByDiscussionIdOrderByCreatedAtAsc(discussionId);
        Map<String, StudentCard> cards = mapper.cards(all.stream().map(c -> c.authorId).toList());
        return all.stream().map(c -> toComment(c, cards.get(c.authorId))).toList();
    }

    public void deleteComment(String userId, String commentId, boolean asAdmin) {
        Comment c = comments.findById(commentId).orElseThrow(() -> ApiException.notFound("Comment not found"));
        if (!asAdmin && !c.authorId.equals(userId)) {
            throw ApiException.forbidden("Only the author can delete this comment");
        }
        long removed = 1;
        List<Comment> replies = comments.findByDiscussionIdOrderByCreatedAtAsc(c.discussionId).stream()
                .filter(x -> commentId.equals(x.parentId)).toList();
        removed += replies.size();
        comments.deleteAll(replies);
        comments.delete(c);
        mongo.updateFirst(Query.query(Criteria.where("_id").is(c.discussionId)),
                new Update().inc("commentCount", -removed), Discussion.class);
    }

    public Discussion require(String id) {
        return discussions.findById(id).orElseThrow(() -> ApiException.notFound("Discussion not found"));
    }

    private List<DiscussionResponse> toResponse(List<Discussion> list, String viewerId) {
        Map<String, StudentCard> authors = mapper.cards(list.stream().map(d -> d.authorId).toList());
        return list.stream().map(d -> new DiscussionResponse(d.id, d.title, d.content, d.category, d.tags,
                d.resourceLinks, d.likeCount, d.commentCount, d.likedBy.contains(viewerId), authors.get(d.authorId),
                d.createdAt)).toList();
    }

    private CommentResponse toComment(Comment c, StudentCard author) {
        return new CommentResponse(c.id, c.discussionId, c.parentId, c.content, author, c.createdAt);
    }
}
