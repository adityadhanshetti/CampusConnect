package com.campusconnect.config;

import com.campusconnect.enums.*;
import com.campusconnect.model.*;
import com.campusconnect.repository.*;
import com.campusconnect.service.ReputationService;
import com.campusconnect.service.SkillService;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * Runs at start-up.
 *  - always: makes sure the admin account and the default categories exist
 *  - only on an empty database and when SEED_DEMO_DATA=true: adds a small, realistic demo campus
 *    so every screen has something to show during development. Turn it off for production.
 */
@Component
public class DataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
    private static final String COLLEGE = "Northfield Institute of Technology";

    private final UserRepository users;
    private final StudentProfileRepository profiles;
    private final HelpRequestRepository helpRequests;
    private final CollaborationRequestRepository requests;
    private final CollaborationRepository collaborations;
    private final TaskRepository tasks;
    private final MessageRepository messages;
    private final DiscussionRepository discussions;
    private final CommentRepository comments;
    private final TeamRequirementRepository teams;
    private final TeamApplicationRepository teamApplications;
    private final FeedbackRepository feedback;
    private final NotificationRepository notifications;
    private final SkillService skillService;
    private final ReputationService reputation;
    private final boolean seedDemo;

    public DataSeeder(UserRepository users, StudentProfileRepository profiles, HelpRequestRepository helpRequests,
                      CollaborationRequestRepository requests, CollaborationRepository collaborations,
                      TaskRepository tasks, MessageRepository messages, DiscussionRepository discussions,
                      CommentRepository comments, TeamRequirementRepository teams,
                      TeamApplicationRepository teamApplications, FeedbackRepository feedback,
                      NotificationRepository notifications, SkillService skillService, ReputationService reputation,
                      @Value("${app.seed.enabled:false}") boolean seedDemo) {
        this.users = users;
        this.profiles = profiles;
        this.helpRequests = helpRequests;
        this.requests = requests;
        this.collaborations = collaborations;
        this.tasks = tasks;
        this.messages = messages;
        this.discussions = discussions;
        this.comments = comments;
        this.teams = teams;
        this.teamApplications = teamApplications;
        this.feedback = feedback;
        this.notifications = notifications;
        this.skillService = skillService;
        this.reputation = reputation;
        this.seedDemo = seedDemo;
    }

    @Override
    public void run(ApplicationArguments args) {
        seedCategories();
        if (seedDemo && users.countByRole(Role.STUDENT) == 0) {
            seedDemoCampus();
            log.info("Demo campus created.");
        } else if (!seedDemo) {
            cleanupDemoCampus();
        }
    }

    /** Removes seeded @northfield.example.edu demo accounts and their sample records without touching real users. */
    private void cleanupDemoCampus() {
        List<User> demoUsers = users.findAll().stream()
                .filter(u -> u.clerkId == null && u.email != null && u.email.endsWith("@northfield.example.edu"))
                .toList();
        if (demoUsers.isEmpty()) {
            return;
        }
        Set<String> demoIds = demoUsers.stream().map(u -> u.id).collect(Collectors.toSet());

        for (String demoId : demoIds) {
            for (Collaboration c : collaborations.findByMemberIdsOrderByUpdatedAtDesc(demoId)) {
                if (demoIds.contains(c.ownerId) || demoIds.containsAll(c.memberIds)) {
                    tasks.deleteByCollaborationId(c.id);
                    messages.deleteByCollaborationId(c.id);
                    feedback.deleteByCollaborationId(c.id);
                    requests.deleteAll(requests.findByCollaborationId(c.id));
                    collaborations.delete(c);
                }
            }
            for (HelpRequest h : helpRequests.findByOwnerIdOrderByCreatedAtDesc(demoId)) {
                requests.deleteAll(requests.findByHelpRequestId(h.id));
                helpRequests.delete(h);
            }
            requests.deleteAll(requests.findBySenderIdOrderByCreatedAtDesc(demoId));
            requests.deleteAll(requests.findByReceiverIdOrderByCreatedAtDesc(demoId));

            for (TeamRequirement t : teams.findByLeaderIdOrderByCreatedAtDesc(demoId)) {
                teamApplications.deleteByTeamId(t.id);
                teams.delete(t);
            }
            teamApplications.deleteAll(teamApplications.findByApplicantIdOrderByCreatedAtDesc(demoId));
            notifications.deleteByUserId(demoId);
            profiles.deleteByUserId(demoId);
        }

        for (Discussion d : discussions.findAll()) {
            if (demoIds.contains(d.authorId)) {
                comments.deleteByDiscussionId(d.id);
                discussions.delete(d);
            }
        }
        List<Comment> demoComments = comments.findAll().stream()
                .filter(c -> demoIds.contains(c.authorId))
                .toList();
        if (!demoComments.isEmpty()) {
            comments.deleteAll(demoComments);
        }

        users.deleteAll(demoUsers);
        log.info("Removed {} seeded demo accounts and their sample campus data", demoUsers.size());
    }

    private void seedCategories() {
        for (String s : List.of("Artificial Intelligence", "Machine Learning", "Deep Learning", "Web Development",
                "Android Development", "Java Development", "Python Development", "Data Science", "Cloud Computing",
                "Cybersecurity", "Blockchain", "UI/UX Design", "Internet of Things", "Competitive Programming")) {
            skillService.ensure(s, SkillType.TECHNICAL);
        }
        for (String s : List.of("Graphic Design", "Content Writing", "Marketing", "Business Development", "Research",
                "Entrepreneurship", "Presentation Design")) {
            skillService.ensure(s, SkillType.NON_TECHNICAL);
        }
        for (String s : List.of("Programming", "AI/ML", "Web Development", "Career Guidance", "College Events",
                "Project Ideas", "General Discussions")) {
            skillService.ensure(s, SkillType.DISCUSSION_CATEGORY);
        }
    }

    // ------------------------------------------------------------------ demo campus

    private void seedDemoCampus() {
        User aarav = student("Aarav Mehta", "aarav", "Computer Science", "3rd Year", "CS21-014", ExperienceLevel.ADVANCED,
                "Full-stack developer who likes shipping small, useful products. Happy to pair on React and Spring Boot.",
                List.of("React", "Java", "Spring Boot", "MongoDB", "REST APIs"), List.of("Web Development", "Cloud Computing"),
                List.of("Docker", "Git", "Postman"), "https://github.com/aarav-mehta-demo");
        User diya = student("Diya Nair", "diya", "Computer Science (AI and ML)", "4th Year", "CS20-102", ExperienceLevel.ADVANCED,
                "Final year ML student. Published a small paper on crop disease detection and enjoy explaining model basics.",
                List.of("Python", "Machine Learning", "TensorFlow", "Pandas", "scikit-learn"), List.of("Machine Learning", "Data Science", "Research"),
                List.of("Jupyter", "NumPy", "Git"), "https://github.com/diya-nair-demo");
        User kabir = student("Kabir Singh", "kabir", "Information Technology", "2nd Year", "IT22-077", ExperienceLevel.INTERMEDIATE,
                "Front-end learner building a portfolio of small apps. Currently deep into React and Tailwind.",
                List.of("React", "JavaScript", "Tailwind CSS", "Node.js"), List.of("Web Development", "UI/UX Design"),
                List.of("Vite", "Git"), "https://github.com/kabir-singh-demo");
        User meera = student("Meera Iyer", "meera", "Design", "3rd Year", "DS21-009", ExperienceLevel.ADVANCED,
                "Product design student. I turn rough ideas into clickable prototypes and clean interfaces.",
                List.of("UI/UX Design", "Figma", "Prototyping", "User Research"), List.of("UI/UX Design", "Presentation Design", "Graphic Design"),
                List.of("Figma", "Adobe XD"), "https://github.com/meera-iyer-demo");
        User rohan = student("Rohan Das", "rohan", "Electronics and Communication", "3rd Year", "EC21-041", ExperienceLevel.INTERMEDIATE,
                "Hardware tinkerer. Sensors, microcontrollers and getting data from a breadboard to a dashboard.",
                List.of("Arduino", "IoT", "C++", "Embedded Systems"), List.of("Internet of Things", "Cloud Computing"),
                List.of("ESP32", "MQTT"), null);
        User sana = student("Sana Khan", "sana", "Computer Science", "1st Year", "CS24-120", ExperienceLevel.BEGINNER,
                "First year and curious about machine learning. I know basic Python and want to build my first real project.",
                List.of("Python", "HTML", "CSS"), List.of("Machine Learning", "Web Development"), List.of("Git"), null);
        User ishaan = student("Ishaan Patel", "ishaan", "Computer Science", "4th Year", "CS20-058", ExperienceLevel.ADVANCED,
                "Android developer with two apps on the Play Store. Mentoring juniors is the best part of my week.",
                List.of("Android", "Kotlin", "Java", "Firebase"), List.of("Android Development", "Competitive Programming"),
                List.of("Android Studio", "Git"), "https://github.com/ishaan-patel-demo");
        User tanya = student("Tanya Roy", "tanya", "Information Technology", "3rd Year", "IT21-033", ExperienceLevel.INTERMEDIATE,
                "Security club member. CTF player, Linux enthusiast and always up for a late-night debugging session.",
                List.of("Cybersecurity", "Linux", "Python", "Networking"), List.of("Cybersecurity", "Competitive Programming"),
                List.of("Wireshark", "Kali Linux"), "https://github.com/tanya-roy-demo");

        mentor(diya, List.of("Machine Learning", "Python", "Research"), "Happy to help with model basics, data cleaning and writing up results.");
        mentor(ishaan, List.of("Android", "Kotlin", "Java"), "Android from first project to Play Store release.");
        achieve(diya, "Smart India Hackathon 2025 finalist", "Best Paper, Northfield Student Symposium");
        achieve(ishaan, "Google Developer Student Club lead 2025", "Two apps published on the Play Store");
        achieve(aarav, "Winner, Northfield Hack 2025");

        // ---- help requests
        HelpRequest mlProject = help(sana, "Need guidance for my first machine learning project",
                "I want to build a model that predicts student performance from attendance and marks. I know basic Python but I am new to pandas and scikit-learn and do not know where to start. Looking for someone who can review my approach and unblock me when I get stuck.",
                "Machine Learning", List.of("Python", "Machine Learning", "Pandas", "scikit-learn"), Difficulty.BEGINNER,
                AssistanceType.LEARNING_NEW_TECHNOLOGY, 40, CollaborationType.INDIVIDUAL, 1);
        HelpRequest reactBug = help(kabir, "Debug a React state bug in my expense tracker",
                "My expense tracker re-renders endlessly after I add a category and I cannot find the cause. The project is small (about 6 components). A second pair of eyes for an hour or two would help a lot.",
                "Web Development", List.of("React", "JavaScript"), Difficulty.INTERMEDIATE, AssistanceType.DEBUGGING, 10,
                CollaborationType.INDIVIDUAL, 1);
        help(rohan, "Send sensor data from ESP32 to a live dashboard",
                "I read temperature and humidity on an ESP32 but I am stuck on sending the readings to a web dashboard in near real time. Looking for help with MQTT or a simple REST approach and a basic React or plain JS chart.",
                "Internet of Things", List.of("IoT", "MQTT", "React", "Node.js"), Difficulty.INTERMEDIATE,
                AssistanceType.PROJECT_DEVELOPMENT, 30, CollaborationType.GROUP, 3);
        help(meera, "Usability review for a campus event app",
                "We are building an app for college events and need honest feedback on the onboarding and event discovery screens. Anyone who can run 5 short user tests with me is welcome.",
                "UI/UX Design", List.of("UI/UX Design", "User Research"), Difficulty.BEGINNER, AssistanceType.UI_UX_ASSISTANCE, 21,
                CollaborationType.GROUP, 2);
        help(diya, "Looking for a research partner on low-resource language NLP",
                "I am planning a small study on sentiment analysis for Hindi-English code-mixed text. Need a partner for data collection and baseline experiments with transformers.",
                "Research", List.of("Python", "Machine Learning", "Research"), Difficulty.ADVANCED, AssistanceType.RESEARCH_ASSISTANCE, 90,
                CollaborationType.INDIVIDUAL, 1);
        help(tanya, "Set up a practice lab for beginner security challenges",
                "The security club wants a small lab (vulnerable web app plus a Linux box) so first years can practise safely. Need help with Docker setup and writing 5 beginner challenges.",
                "Cybersecurity", List.of("Cybersecurity", "Linux", "Docker"), Difficulty.INTERMEDIATE, AssistanceType.TEAM_FORMATION, 45,
                CollaborationType.GROUP, 3);

        // ---- one pending request so inboxes are not empty
        CollaborationRequest pending = new CollaborationRequest();
        pending.senderId = diya.id;
        pending.receiverId = sana.id;
        pending.helpRequestId = mlProject.id;
        pending.message = "I have helped two juniors through their first scikit-learn project. I can walk you through cleaning the data and picking a baseline model this weekend.";
        pending.skills = List.of("Python", "Machine Learning", "scikit-learn");
        pending.dedupeKey = diya.id + "|" + sana.id + "|" + mlProject.id;
        requests.save(pending);

        // ---- active collaboration: Aarav helps Kabir
        CollaborationRequest accepted = new CollaborationRequest();
        accepted.senderId = aarav.id;
        accepted.receiverId = kabir.id;
        accepted.helpRequestId = reactBug.id;
        accepted.message = "I debugged a similar render loop last month. Let me take a look at your effect dependencies.";
        accepted.skills = List.of("React", "JavaScript");
        accepted.status = RequestStatus.ACCEPTED;
        accepted.dedupeKey = aarav.id + "|" + kabir.id + "|" + reactBug.id;
        Collaboration active = new Collaboration();
        active.title = reactBug.title;
        active.description = reactBug.description;
        active.helpRequestId = reactBug.id;
        active.ownerId = kabir.id;
        active.memberIds = new ArrayList<>(List.of(kabir.id, aarav.id));
        active.requiredSkills = reactBug.requiredSkills;
        active.startDate = LocalDate.now().minusDays(3);
        active.deadline = LocalDate.now().plusDays(7);
        active.repoUrl = "https://github.com/kabir-singh-demo/expense-tracker";
        active.milestones = new ArrayList<>(List.of(milestone("Reproduce the render loop", true),
                milestone("Fix the category effect", false), milestone("Add a regression test", false)));
        active = collaborations.save(active);
        accepted.collaborationId = active.id;
        requests.save(accepted);
        reactBug.status = HelpRequestStatus.IN_PROGRESS;
        reactBug.collaborationId = active.id;
        helpRequests.save(reactBug);
        task(active, "Reproduce the loop with a minimal example", aarav, kabir, TaskStatus.COMPLETED, 2);
        task(active, "Move the category effect behind a stable dependency", kabir, aarav, TaskStatus.IN_PROGRESS, 4);
        task(active, "Write a test for adding a category", kabir, kabir, TaskStatus.TODO, 6);
        message(active, kabir, "Thanks for jumping in. The loop starts as soon as I add a category.");
        message(active, aarav, "Looks like the effect depends on an object that is recreated every render. I will push a reproduction to your repo.");
        message(active, kabir, "Got it, I can see the warning in the console now.");

        // ---- completed collaboration with feedback: Diya and Ishaan
        Collaboration done = new Collaboration();
        done.title = "Plant disease detector mobile app";
        done.description = "An Android app that runs a small TensorFlow Lite model to flag common leaf diseases from a photo.";
        done.ownerId = diya.id;
        done.memberIds = new ArrayList<>(List.of(diya.id, ishaan.id));
        done.requiredSkills = List.of("Android", "Machine Learning", "Kotlin");
        done.startDate = LocalDate.now().minusDays(70);
        done.deadline = LocalDate.now().minusDays(15);
        done.status = CollaborationStatus.COMPLETED;
        done.completedAt = Instant.now().minus(12, ChronoUnit.DAYS);
        done.repoUrl = "https://github.com/diya-nair-demo/plant-doctor";
        done.milestones = new ArrayList<>(List.of(milestone("Train the model", true), milestone("Integrate TFLite", true), milestone("Field test", true)));
        done = collaborations.save(done);
        task(done, "Train and export the TFLite model", diya, diya, TaskStatus.COMPLETED, -40);
        task(done, "Build the camera and result screens", ishaan, diya, TaskStatus.COMPLETED, -30);
        for (int i = 0; i < 6; i++) {
            message(done, i % 2 == 0 ? diya : ishaan, i % 2 == 0 ? "Model v" + (i + 1) + " is exported, accuracy is improving." : "Integrated build " + (i + 1) + " is on the shared drive.");
        }
        feedbackFor(done, ishaan, diya, 5, 5, 4, 5, "Diya explains things clearly and delivered a model that actually worked on a phone.");
        feedbackFor(done, diya, ishaan, 5, 5, 5, 5, "Ishaan is fast, careful and great at unblocking. Would team up again.");
        reputation.refresh(diya.id);
        reputation.refresh(ishaan.id);

        // ---- community
        Discussion d1 = discussion(aarav, "How do you structure a Spring Boot project so it stays readable?",
                "I keep ending up with fat controllers. What folder structure and layering do you use for projects with 10 plus entities? Looking for something a team of three can follow without a long guide.",
                "Programming", List.of("Spring Boot", "Architecture"));
        Discussion d2 = discussion(diya, "Free resources that actually helped me learn ML fundamentals",
                "After three years, these are the ones I kept coming back to: the Andrew Ng classic course for intuition, fast.ai for building things quickly, and the scikit-learn user guide for everything in between. Share yours below.",
                "AI/ML", List.of("Learning", "Resources"));
        Discussion d3 = discussion(meera, "Anyone interested in a design sprint for the tech fest website?",
                "The fest is six weeks away and the current site is a PDF. I would love a small group: one designer, two developers, and someone to write the copy. Comment if you want in.",
                "College Events", List.of("Tech Fest", "Design"));
        discussion(ishaan, "How I prepared for campus placements as an Android developer",
                "Three things made the difference: a polished app on the Play Store, two solid DSA patterns I could explain from scratch, and mock interviews with seniors. Ask me anything about the process.",
                "Career Guidance", List.of("Placements", "Android"));
        discussion(tanya, "Project idea: campus lost and found with image search",
                "Students lose things all the time and notice boards do not scale. A simple app where you post a photo and others can search similar items could be a good semester project. Who has built something like this?",
                "Project Ideas", List.of("Idea", "Computer Vision"));
        comment(d1, kabir, null, "I split by feature instead of by layer and it cleared up most of the mess.");
        Comment reply = comment(d1, aarav, null, "Same here. Package-by-feature plus a thin service layer works well for small teams.");
        comment(d1, kabir, reply, "That is what I will try on my next project, thanks.");
        comment(d2, sana, null, "Saving this. The scikit-learn guide is surprisingly readable.");
        comment(d3, kabir, null, "Count me in for the front-end work.");
        like(d1, diya, kabir, sana);
        like(d2, aarav, kabir, sana, rohan, tanya);
        like(d3, aarav);

        // ---- teams
        TeamRequirement team = new TeamRequirement();
        team.leaderId = aarav.id;
        team.projectName = "AI-Based Healthcare Assistant";
        team.eventName = "Northfield Hack 2027";
        team.description = "A symptom checker that explains likely causes in plain language and tells students when to see a doctor. Hackathon build, three weeks to a working demo.";
        team.roles = new ArrayList<>(List.of(role("ML Developer", 1, "Python", "Machine Learning"),
                role("React Developer", 1, "React", "JavaScript"), role("UI/UX Designer", 1, "UI/UX Design", "Figma")));
        team.requiredSkills = List.of("Python", "Machine Learning", "React", "JavaScript", "UI/UX Design", "Figma");
        team.teamSize = 4;
        team.deadline = LocalDate.now().plusDays(45);
        team.memberIds = new ArrayList<>(List.of(aarav.id));
        teams.save(team);
        TeamRequirement team2 = new TeamRequirement();
        team2.leaderId = tanya.id;
        team2.projectName = "Capture the Flag practice platform";
        team2.description = "A small platform with beginner challenges for the security club. Looking for people who like building and breaking web apps.";
        team2.roles = new ArrayList<>(List.of(role("Backend Developer", 1, "Python", "Docker"), role("Challenge Author", 2, "Cybersecurity", "Linux")));
        team2.requiredSkills = List.of("Python", "Docker", "Cybersecurity", "Linux");
        team2.teamSize = 4;
        team2.deadline = LocalDate.now().plusDays(60);
        team2.memberIds = new ArrayList<>(List.of(tanya.id));
        teams.save(team2);
    }

    // ------------------------------------------------------------------ helpers

    private User student(String name, String slug, String dept, String year, String roll, ExperienceLevel level, String bio,
                         List<String> skills, List<String> interests, List<String> tech, String github) {
        User u = new User();
        u.fullName = name;
        u.email = slug + "@northfield.example.edu";
        u.emailVerified = true;
        u.college = COLLEGE;
        u.department = dept;
        u.academicYear = year;
        u.rollNumber = roll;
        u = users.save(u);
        StudentProfile p = new StudentProfile();
        p.userId = u.id;
        p.fullName = name;
        p.college = COLLEGE;
        p.department = dept;
        p.academicYear = year;
        p.bio = bio;
        p.skills = new ArrayList<>(skills);
        p.interests = new ArrayList<>(interests);
        p.technologies = new ArrayList<>(tech);
        p.experienceLevel = level;
        p.github = github;
        profiles.save(p);
        return u;
    }

    private void mentor(User u, List<String> skills, String bio) {
        StudentProfile p = profiles.findByUserId(u.id).orElseThrow();
        p.mentor = true;
        p.mentorSkills = new ArrayList<>(skills);
        p.mentorBio = bio;
        profiles.save(p);
    }

    private void achieve(User u, String... items) {
        StudentProfile p = profiles.findByUserId(u.id).orElseThrow();
        p.achievements = new ArrayList<>(List.of(items));
        profiles.save(p);
    }

    private HelpRequest help(User owner, String title, String description, String category, List<String> skills,
                             Difficulty difficulty, AssistanceType type, int daysToFinish, CollaborationType ct, int needed) {
        HelpRequest h = new HelpRequest();
        h.ownerId = owner.id;
        h.title = title;
        h.description = description;
        h.category = category;
        h.requiredSkills = new ArrayList<>(skills);
        h.difficulty = difficulty;
        h.assistanceType = type;
        h.expectedCompletionDate = LocalDate.now().plusDays(daysToFinish);
        h.collaborationType = ct;
        h.collaboratorsNeeded = needed;
        return helpRequests.save(h);
    }

    private Milestone milestone(String title, boolean completed) {
        Milestone m = new Milestone();
        m.id = UUID.randomUUID().toString();
        m.title = title;
        m.completed = completed;
        m.dueDate = LocalDate.now().plusDays(5);
        return m;
    }

    private void task(Collaboration c, String title, User assignee, User creator, TaskStatus status, int dueInDays) {
        Task t = new Task();
        t.collaborationId = c.id;
        t.title = title;
        t.assigneeId = assignee.id;
        t.createdBy = creator.id;
        t.status = status;
        t.deadline = LocalDate.now().plusDays(dueInDays);
        if (status == TaskStatus.COMPLETED) {
            t.completedAt = Instant.now().minus(1, ChronoUnit.DAYS);
        }
        tasks.save(t);
    }

    private void message(Collaboration c, User sender, String text) {
        Message m = new Message();
        m.collaborationId = c.id;
        m.senderId = sender.id;
        m.senderName = sender.fullName;
        m.content = text;
        messages.save(m);
    }

    private void feedbackFor(Collaboration c, User reviewer, User reviewee, int overall, int tech, int comm, int team, String text) {
        Feedback f = new Feedback();
        f.collaborationId = c.id;
        f.reviewerId = reviewer.id;
        f.revieweeId = reviewee.id;
        f.overall = overall;
        f.technical = tech;
        f.communication = comm;
        f.teamwork = team;
        f.review = text;
        feedback.save(f);
    }

    private Discussion discussion(User author, String title, String content, String category, List<String> tags) {
        Discussion d = new Discussion();
        d.authorId = author.id;
        d.authorName = author.fullName;
        d.title = title;
        d.content = content;
        d.category = category;
        d.tags = new ArrayList<>(tags);
        return discussions.save(d);
    }

    private Comment comment(Discussion d, User author, Comment parent, String text) {
        Comment c = new Comment();
        c.discussionId = d.id;
        c.parentId = parent == null ? null : parent.id;
        c.authorId = author.id;
        c.authorName = author.fullName;
        c.content = text;
        c = comments.save(c);
        d.commentCount++;
        discussions.save(d);
        return c;
    }

    private void like(Discussion d, User... fans) {
        for (User u : fans) {
            d.likedBy.add(u.id);
        }
        d.likeCount = d.likedBy.size();
        discussions.save(d);
    }

    private RoleSlot role(String title, int count, String... skills) {
        RoleSlot r = new RoleSlot();
        r.title = title;
        r.count = count;
        r.skills = new ArrayList<>(List.of(skills));
        return r;
    }
}
