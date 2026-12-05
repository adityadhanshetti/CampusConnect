package com.campusconnect.service;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/** Reads a user's email and name from Clerk's Backend API. Only used the first time a Clerk user is seen. */
@Component
public class ClerkApiClient {

    private static final Logger log = LoggerFactory.getLogger(ClerkApiClient.class);

    public record ClerkUser(String email, boolean emailVerified, String fullName, String imageUrl) {
    }

    private final RestClient http;
    private final String secretKey;

    public ClerkApiClient(@Value("${app.clerk.secret-key}") String secretKey, @Value("${app.clerk.api-url}") String apiUrl) {
        this.secretKey = secretKey;
        this.http = RestClient.builder().baseUrl(apiUrl).build();
    }

    public boolean isConfigured() {
        return secretKey != null && !secretKey.isBlank();
    }

    public Optional<ClerkUser> fetch(String clerkUserId) {
        if (!isConfigured()) {
            return Optional.empty();
        }
        try {
            JsonNode u = http.get().uri("/v1/users/{id}", clerkUserId)
                    .header("Authorization", "Bearer " + secretKey)
                    .retrieve().body(JsonNode.class);
            if (u == null) {
                return Optional.empty();
            }
            String primaryId = u.path("primary_email_address_id").asText("");
            String email = null;
            boolean verified = false;
            for (JsonNode e : u.path("email_addresses")) {
                if (email == null || e.path("id").asText().equals(primaryId)) {
                    email = e.path("email_address").asText(null);
                    verified = "verified".equals(e.path("verification").path("status").asText());
                }
            }
            String name = (u.path("first_name").asText("") + " " + u.path("last_name").asText("")).trim();
            return Optional.of(new ClerkUser(email, verified, name.isEmpty() ? null : name, u.path("image_url").asText(null)));
        } catch (RuntimeException e) {
            log.warn("Could not read Clerk user {}: {}", clerkUserId, e.getMessage());
            return Optional.empty();
        }
    }
}
