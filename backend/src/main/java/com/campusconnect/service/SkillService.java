package com.campusconnect.service;

import com.campusconnect.dto.MiscDtos.SkillRequest;
import com.campusconnect.dto.MiscDtos.SkillResponse;
import com.campusconnect.enums.SkillType;
import com.campusconnect.exception.ApiException;
import com.campusconnect.model.Skill;
import com.campusconnect.repository.SkillRepository;
import com.campusconnect.util.TextUtil;
import java.util.List;
import org.springframework.stereotype.Service;

/** Skill, interest and discussion categories. Students read them, admins manage them. */
@Service
public class SkillService {

    private final SkillRepository repository;

    public SkillService(SkillRepository repository) {
        this.repository = repository;
    }

    public List<SkillResponse> listActive() {
        return repository.findByActiveTrueOrderByTypeAscNameAsc().stream().map(this::toDto).toList();
    }

    public List<SkillResponse> listAll() {
        return repository.findAll().stream()
                .sorted(java.util.Comparator.comparing((Skill s) -> s.type).thenComparing(s -> s.name.toLowerCase()))
                .map(this::toDto).toList();
    }

    public SkillResponse create(SkillRequest req) {
        String name = TextUtil.clean(req.name());
        if (repository.existsByNameIgnoreCaseAndType(name, req.type())) {
            throw ApiException.conflict("That category already exists");
        }
        Skill s = new Skill();
        s.name = name;
        s.type = req.type();
        return toDto(repository.save(s));
    }

    public SkillResponse update(String id, SkillRequest req) {
        Skill s = repository.findById(id).orElseThrow(() -> ApiException.notFound("Category not found"));
        String name = TextUtil.clean(req.name());
        boolean changed = !name.equalsIgnoreCase(s.name) || req.type() != s.type;
        if (changed && repository.existsByNameIgnoreCaseAndType(name, req.type())) {
            throw ApiException.conflict("That category already exists");
        }
        s.name = name;
        s.type = req.type();
        return toDto(repository.save(s));
    }

    public SkillResponse setActive(String id, boolean active) {
        Skill s = repository.findById(id).orElseThrow(() -> ApiException.notFound("Category not found"));
        s.active = active;
        return toDto(repository.save(s));
    }

    public void delete(String id) {
        if (!repository.existsById(id)) {
            throw ApiException.notFound("Category not found");
        }
        repository.deleteById(id);
    }

    /** Inserts missing defaults without touching anything an admin changed. */
    public void ensure(String name, SkillType type) {
        if (!repository.existsByNameIgnoreCaseAndType(name, type)) {
            Skill s = new Skill();
            s.name = name;
            s.type = type;
            repository.save(s);
        }
    }

    private SkillResponse toDto(Skill s) {
        return new SkillResponse(s.id, s.name, s.type, s.active);
    }
}
