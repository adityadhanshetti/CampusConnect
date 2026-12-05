package com.campusconnect;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.campusconnect.enums.Role;
import com.campusconnect.exception.ApiException;
import com.campusconnect.model.StudentProfile;
import com.campusconnect.model.User;
import com.campusconnect.repository.StudentProfileRepository;
import com.campusconnect.repository.UserRepository;
import com.campusconnect.security.ClerkTokenVerifier;
import com.campusconnect.service.AccountService;
import com.campusconnect.service.ClerkApiClient;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

class ClerkAuthTest {

    private static RSAPrivateKey privateKey;
    private static ClerkTokenVerifier verifier;

    @BeforeAll
    static void keys() throws Exception {
        KeyPairGenerator gen = KeyPairGenerator.getInstance("RSA");
        gen.initialize(2048);
        KeyPair pair = gen.generateKeyPair();
        privateKey = (RSAPrivateKey) pair.getPrivate();
        verifier = new ClerkTokenVerifier(NimbusJwtDecoder.withPublicKey((RSAPublicKey) pair.getPublic()).build());
    }

    private static String token(RSAPrivateKey key, String sub, long lifetimeSeconds, String email, String name) throws Exception {
        JWTClaimsSet.Builder claims = new JWTClaimsSet.Builder().subject(sub).issuer("https://clerk.test")
                .issueTime(new Date()).expirationTime(Date.from(Instant.now().plusSeconds(lifetimeSeconds)));
        if (email != null) {
            claims.claim("email", email);
        }
        if (name != null) {
            claims.claim("name", name);
        }
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.RS256), claims.build());
        jwt.sign(new RSASSASigner(key));
        return jwt.serialize();
    }

    @Test
    void acceptsAValidSignedToken() throws Exception {
        Jwt jwt = verifier.verify(token(privateKey, "user_123", 60, "a@college.edu", "Asha"));
        assertNotNull(jwt);
        assertEquals("user_123", jwt.getSubject());
    }

    @Test
    void rejectsExpiredForgedAndGarbageTokens() throws Exception {
        assertNull(verifier.verify(token(privateKey, "user_123", -600, null, null)));

        KeyPairGenerator gen = KeyPairGenerator.getInstance("RSA");
        gen.initialize(2048);
        RSAPrivateKey attacker = (RSAPrivateKey) gen.generateKeyPair().getPrivate();
        assertNull(verifier.verify(token(attacker, "user_123", 60, null, null)));

        assertNull(verifier.verify("not-a-token"));
        assertNull(verifier.verify(""));
        assertNull(verifier.verify(null));
    }

    @Test
    void refusesEverythingWhenClerkIsNotConfigured() throws Exception {
        ClerkTokenVerifier unconfigured = new ClerkTokenVerifier("", "");
        assertNull(unconfigured.verify(token(privateKey, "user_123", 60, null, null)));
    }

    // ---- account provisioning ----

    private static class Fixture {
        final UserRepository users = mock(UserRepository.class);
        final StudentProfileRepository profiles = mock(StudentProfileRepository.class);
        final ClerkApiClient clerk = mock(ClerkApiClient.class);
        final List<User> saved = new ArrayList<>();
        final List<StudentProfile> savedProfiles = new ArrayList<>();

        Fixture() {
            when(users.findByClerkId(any())).thenReturn(Optional.empty());
            when(users.findByEmailIgnoreCase(any())).thenReturn(Optional.empty());
            when(users.save(any(User.class))).thenAnswer(inv -> {
                User u = inv.getArgument(0);
                if (u.id == null) {
                    u.id = "665f1c2e8a1b2c3d4e5f6a" + (10 + saved.size());
                }
                saved.add(u);
                return u;
            });
            when(profiles.findByUserId(any())).thenReturn(Optional.empty());
            when(profiles.save(any(StudentProfile.class))).thenAnswer(inv -> {
                savedProfiles.add(inv.getArgument(0));
                return inv.getArgument(0);
            });
        }

        AccountService service(String domains, String adminEmail) {
            return new AccountService(users, profiles, clerk, domains, adminEmail);
        }
    }

    private Jwt jwt(String sub, String email, String name) throws Exception {
        return verifier.verify(token(privateKey, sub, 60, email, name));
    }

    @Test
    void firstSignInCreatesAStudentAndProfileFromTheTokenClaims() throws Exception {
        Fixture f = new Fixture();
        User u = f.service("", "admin@x.edu").resolve(jwt("user_1", "Asha@College.edu", "Asha Rao"));
        assertEquals("asha@college.edu", u.email);
        assertEquals("Asha Rao", u.fullName);
        assertEquals(Role.STUDENT, u.role);
        assertEquals("user_1", u.clerkId);
        assertTrue(u.emailVerified);
        assertEquals(1, f.savedProfiles.size());
        assertFalse(AccountService.isOnboarded(u), "college details are collected after sign-in");
    }

    @Test
    void theConfiguredAdminEmailBecomesAdminWithoutAProfile() throws Exception {
        Fixture f = new Fixture();
        User u = f.service("", "boss@college.edu").resolve(jwt("user_2", "boss@college.edu", "The Boss"));
        assertEquals(Role.ADMIN, u.role);
        assertTrue(f.savedProfiles.isEmpty());
        assertTrue(AccountService.isOnboarded(u));
    }

    @Test
    void anExistingAccountIsLinkedByEmailInsteadOfDuplicated() throws Exception {
        Fixture f = new Fixture();
        User existing = new User();
        existing.id = "665f1c2e8a1b2c3d4e5f6a99";
        existing.email = "kabir@college.edu";
        existing.fullName = "Kabir";
        when(f.users.findByEmailIgnoreCase("kabir@college.edu")).thenReturn(Optional.of(existing));
        User u = f.service("", "").resolve(jwt("user_3", "kabir@college.edu", null));
        assertEquals(existing.id, u.id);
        assertEquals("user_3", u.clerkId);
    }

    @Test
    void anEmailLinkedToAnotherSignInIsRefused() throws Exception {
        Fixture f = new Fixture();
        User existing = new User();
        existing.email = "kabir@college.edu";
        existing.clerkId = "user_other";
        when(f.users.findByEmailIgnoreCase("kabir@college.edu")).thenReturn(Optional.of(existing));
        ApiException e = assertThrows(ApiException.class, () -> f.service("", "").resolve(jwt("user_4", "kabir@college.edu", null)));
        assertEquals(409, e.getStatus().value());
    }

    @Test
    void emailsOutsideTheAllowedDomainsAreRefused() throws Exception {
        Fixture f = new Fixture();
        AccountService service = f.service("college.edu,ac.in", "");
        assertThrows(ApiException.class, () -> service.resolve(jwt("user_5", "person@gmail.com", null)));
        assertNotNull(service.resolve(jwt("user_6", "person@cs.college.edu", null)));
        assertNotNull(service.resolve(jwt("user_7", "person@iit.ac.in", null)));
        assertThrows(ApiException.class, () -> service.resolve(jwt("user_8", "person@evilcollege.edu", null)));
    }

    @Test
    void aTokenWithoutAnEmailNeedsTheClerkApiOtherwiseItIsRefused() throws Exception {
        Fixture f = new Fixture();
        when(f.clerk.fetch("user_9")).thenReturn(Optional.empty());
        assertThrows(ApiException.class, () -> f.service("", "").resolve(jwt("user_9", null, null)));

        when(f.clerk.fetch("user_10")).thenReturn(Optional.of(new ClerkApiClient.ClerkUser("new@college.edu", true, "New Person", null)));
        assertEquals("new@college.edu", f.service("", "").resolve(jwt("user_10", null, null)).email);

        when(f.clerk.fetch("user_11")).thenReturn(Optional.of(new ClerkApiClient.ClerkUser("un@college.edu", false, "Un Verified", null)));
        assertThrows(ApiException.class, () -> f.service("", "").resolve(jwt("user_11", null, null)));
    }

    @Test
    void studentsAreOnboardedOnceAllCollegeFieldsExist() {
        User u = new User();
        u.role = Role.STUDENT;
        u.college = "Northfield";
        u.department = "CS";
        u.academicYear = "2nd Year";
        assertFalse(AccountService.isOnboarded(u));
        u.rollNumber = "CS-42";
        assertTrue(AccountService.isOnboarded(u));
    }
}
