package com.campusconnect.security;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;

/**
 * Checks the session token Clerk gives the browser: RS256 signature against Clerk's published keys,
 * expiry, not-before and (when configured) the issuer. Clerk signs the tokens, so this API never sees a password.
 */
@Component
public class ClerkTokenVerifier {

    private static final Logger log = LoggerFactory.getLogger(ClerkTokenVerifier.class);

    private final JwtDecoder decoder;

    @Autowired
    public ClerkTokenVerifier(@Value("${app.clerk.jwks-url}") String jwksUrl, @Value("${app.clerk.issuer}") String issuer) {
        if (jwksUrl == null || jwksUrl.isBlank()) {
            log.warn("CLERK_JWKS_URL is not set: every request that needs sign-in will be refused until it is configured");
            this.decoder = null;
            return;
        }
        NimbusJwtDecoder nimbus = NimbusJwtDecoder.withJwkSetUri(jwksUrl.trim()).build();
        OAuth2TokenValidator<Jwt> validator = issuer == null || issuer.isBlank()
                ? JwtValidators.createDefault()
                : JwtValidators.createDefaultWithIssuer(issuer.trim());
        nimbus.setJwtValidator(validator);
        this.decoder = nimbus;
    }

    /** For tests: use any decoder, for example one built from a locally generated key. */
    public ClerkTokenVerifier(JwtDecoder decoder) {
        this.decoder = decoder;
    }

    /** Returns the verified token, or null when it is missing, expired, forged or from another issuer. */
    public Jwt verify(String token) {
        if (decoder == null || token == null || token.isBlank()) {
            return null;
        }
        try {
            return decoder.decode(token);
        } catch (JwtException e) {
            log.debug("Rejected token: {}", e.getMessage());
            return null;
        }
    }
}
