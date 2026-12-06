package com.campusconnect.config;

import static org.junit.jupiter.api.Assertions.*;

import com.campusconnect.enums.Role;
import com.campusconnect.enums.SkillType;
import com.campusconnect.model.User;
import com.campusconnect.repository.*;
import com.campusconnect.service.ReputationService;
import com.campusconnect.service.SkillService;
import java.lang.reflect.Proxy;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;

class DataSeederTest {

    @SuppressWarnings("unchecked")
    private static <T> T noopRepo(Class<T> type) {
        return (T) Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[]{type}, (proxy, method, args) -> {
            Class<?> ret = method.getReturnType();
            if (ret == List.class) return List.of();
            if (ret == long.class || ret == Long.class) return 0L;
            if (ret == boolean.class || ret == Boolean.class) return false;
            return null;
        });
    }

    @Test
    void whenSeedDemoIsFalseItSeedsOnlyCategoriesAndRemovesDemoUsers() {
        User demo = new User();
        demo.id = "demo1";
        demo.email = "aarav@northfield.example.edu";
        demo.clerkId = null;
        demo.role = Role.STUDENT;

        User real = new User();
        real.id = "real1";
        real.email = "student@college.edu";
        real.clerkId = "user_real_123";
        real.role = Role.STUDENT;

        List<User> store = new ArrayList<>(List.of(demo, real));
        List<String> ensuredSkills = new ArrayList<>();

        UserRepository userRepo = (UserRepository) Proxy.newProxyInstance(
                UserRepository.class.getClassLoader(),
                new Class<?>[]{UserRepository.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "findAll" -> new ArrayList<>(store);
                    case "deleteAll" -> {
                        @SuppressWarnings("unchecked")
                        Iterable<User> toDelete = (Iterable<User>) args[0];
                        toDelete.forEach(store::remove);
                        yield null;
                    }
                    case "countByRole" -> (long) store.size();
                    default -> null;
                });

        SkillService skillService = new SkillService(noopRepo(SkillRepository.class)) {
            @Override
            public void ensureAll(Map<SkillType, List<String>> defaultsByType) {
                defaultsByType.values().forEach(ensuredSkills::addAll);
            }

            @Override
            public void ensure(String name, SkillType type) {
                ensuredSkills.add(name);
            }
        };

        ReputationService reputation = new ReputationService(
                noopRepo(FeedbackRepository.class),
                noopRepo(CollaborationRepository.class),
                noopRepo(StudentProfileRepository.class),
                noopRepo(MentorshipRequestRepository.class),
                null);

        DataSeeder seeder = new DataSeeder(
                userRepo,
                noopRepo(StudentProfileRepository.class),
                noopRepo(HelpRequestRepository.class),
                noopRepo(CollaborationRequestRepository.class),
                noopRepo(CollaborationRepository.class),
                noopRepo(TaskRepository.class),
                noopRepo(MessageRepository.class),
                noopRepo(DiscussionRepository.class),
                noopRepo(CommentRepository.class),
                noopRepo(TeamRequirementRepository.class),
                noopRepo(TeamApplicationRepository.class),
                noopRepo(FeedbackRepository.class),
                noopRepo(NotificationRepository.class),
                skillService,
                reputation,
                false);

        seeder.run(new DefaultApplicationArguments());

        assertFalse(ensuredSkills.isEmpty(), "Default skill and discussion categories must still be seeded");
        assertEquals(1, store.size(), "Demo user should be removed while real user remains");
        assertEquals("real1", store.get(0).id);
    }
}
