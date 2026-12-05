package com.campusconnect.service;

import com.campusconnect.dto.AuthDtos.UserSummary;
import com.campusconnect.enums.Role;
import com.campusconnect.exception.ApiException;
import com.campusconnect.model.StudentProfile;
import com.campusconnect.model.User;
import com.campusconnect.repository.StudentProfileRepository;
import com.campusconnect.repository.UserRepository;
import com.campusconnect.util.TextUtil;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;

/**
 * Connects a Clerk identity to a CampusConnect account.
 * Clerk proves who the person is. This service decides what they may do here: the first time a Clerk user shows up an
 * account (and a student profile) is created, the college email rule is applied, and the configured administrator
 * email becomes the ADMIN.
 */
@Service
public class AccountService {

    private static final Logger log = LoggerFactory.getLogger(AccountService.class);
    private static final Duration LAST_LOGIN_GRANULARITY = Duration.ofMinutes(10);

    private final UserRepository users;
    private final StudentProfileRepository profiles;
    private final ClerkApiClient clerk;
    private final List<String> allowedDomains;
    private final String adminEmail;

    public AccountService(UserRepository users, StudentProfileRepository profiles, ClerkApiClient clerk,
                          @Value("${app.college.allowed-domains}") String domains,
                          @Value("${app.admin.email}") String adminEmail) {
        this.users = users;
        this.profiles = profiles;
        this.clerk = clerk;
        this.allowedDomains = Arrays.stream(domains.split(",")).map(String::trim)
                .map(String::toLowerCase).filter(s -> !s.isEmpty()).toList();
        this.adminEmail = adminEmail == null ? "" : adminEmail.trim().toLowerCase();
    }

    /** The local account for a verified Clerk token. Creates it on first sight. Throws ApiException when it must be refused. */
    public User resolve(Jwt jwt) {
        String clerkId = jwt.getSubject();
        Optional<User> known = users.findByClerkId(clerkId);
        User user = known.orElseGet(() -> provision(clerkId, jwt));
        touchLastLogin(user);
        return user;
    }

    private synchronized User provision(String clerkId, Jwt jwt) {
        // Several requests can arrive together on the very first page load
        Optional<User> again = users.findByClerkId(clerkId);
        if (again.isPresent()) {
            return again.get();
        }

        String email = jwt.getClaimAsString("email");
        String name = jwt.getClaimAsString("name");
        String image = null;
        if (email == null || email.isBlank()) {
            ClerkApiClient.ClerkUser cu = clerk.fetch(clerkId).orElseThrow(() -> ApiException.unauthorized(
                    "Could not read your email from Clerk. Set CLERK_SECRET_KEY or add an email claim to the session token"));
            if (cu.email() == null || !cu.emailVerified()) {
                throw ApiException.forbidden("Verify your email address with Clerk to continue");
            }
            email = cu.email();
            name = name == null || name.isBlank() ? cu.fullName() : name;
            image = cu.imageUrl();
        }
        email = TextUtil.lower(email.trim());
        assertCollegeEmail(email);

        User user = users.findByEmailIgnoreCase(email).orElse(null);
        if (user != null) {
            if (user.clerkId != null && !user.clerkId.equals(clerkId)) {
                throw ApiException.conflict("This email is already linked to a different sign-in");
            }
            user.clerkId = clerkId; // an account that existed before Clerk, linked by its verified email
        } else {
            user = new User();
            user.email = email;
            user.clerkId = clerkId;
            user.fullName = name == null || name.isBlank() ? email.substring(0, email.indexOf('@')) : TextUtil.clean(name);
        }
        user.emailVerified = true;
        if (email.equals(adminEmail)) {
            user.role = Role.ADMIN;
        }
        try {
            user = users.save(user);
        } catch (DuplicateKeyException e) {
            return users.findByClerkId(clerkId).orElseThrow(() -> e);
        }
        if (user.role == Role.STUDENT && profiles.findByUserId(user.id).isEmpty()) {
            StudentProfile p = new StudentProfile();
            p.userId = user.id;
            syncProfile(p, user);
            if (image != null) {
                p.photoUrl = image;
            }
            profiles.save(p);
        }
        log.info("Created account for a new Clerk user ({})", user.role);
        return user;
    }

    private void touchLastLogin(User user) {
        Instant now = Instant.now();
        if (user.lastLoginAt == null || Duration.between(user.lastLoginAt, now).compareTo(LAST_LOGIN_GRANULARITY) > 0) {
            user.lastLoginAt = now;
            users.save(user);
        }
    }

    public UserSummary summary(User user) {
        String photo = profiles.findByUserId(user.id).map(p -> p.photoUrl).orElse(null);
        return new UserSummary(user.id, user.email, user.fullName, user.role, user.college, user.department,
                user.academicYear, photo, isOnboarded(user));
    }

    public UserSummary me(String userId) {
        return summary(users.findById(userId).orElseThrow(() -> ApiException.notFound("Account not found")));
    }

    /** A student is ready to use the app once college, department, year and roll number are filled in. */
    public static boolean isOnboarded(User u) {
        if (u.role == Role.ADMIN) {
            return true;
        }
        return notBlank(u.college) && notBlank(u.department) && notBlank(u.academicYear) && notBlank(u.rollNumber);
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }

    /** Copies the identity fields from the user onto its profile. */
    public static void syncProfile(StudentProfile profile, User user) {
        profile.fullName = user.fullName;
        profile.college = user.college;
        profile.department = user.department;
        profile.academicYear = user.academicYear;
    }

    private void assertCollegeEmail(String email) {
        if (allowedDomains.isEmpty()) {
            return;
        }
        String domain = email.substring(email.indexOf('@') + 1);
        boolean ok = allowedDomains.stream().anyMatch(d -> domain.equals(d) || domain.endsWith("." + d));
        if (!ok) {
            throw ApiException.forbidden("Please sign in with your college email address (" + String.join(", ", allowedDomains) + ")");
        }
    }
}
