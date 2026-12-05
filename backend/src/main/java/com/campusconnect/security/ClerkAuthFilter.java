package com.campusconnect.security;

import com.campusconnect.enums.AccountStatus;
import com.campusconnect.exception.ApiException;
import com.campusconnect.model.User;
import com.campusconnect.service.AccountService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Reads "Authorization: Bearer ...", verifies the Clerk session token and loads the matching local account.
 * The account is read from the database on every request, so suspending it takes effect immediately.
 */
@Component
public class ClerkAuthFilter extends OncePerRequestFilter {

    private final ClerkTokenVerifier verifier;
    private final AccountService accounts;

    public ClerkAuthFilter(ClerkTokenVerifier verifier, AccountService accounts) {
        this.verifier = verifier;
        this.accounts = accounts;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            Jwt jwt = verifier.verify(header.substring(7));
            if (jwt != null) {
                try {
                    User user = accounts.resolve(jwt);
                    if (user.status == AccountStatus.ACTIVE) {
                        AuthUser principal = new AuthUser(user.id, user.email, user.fullName, user.role);
                        var auth = new UsernamePasswordAuthenticationToken(principal, null,
                                List.of(new SimpleGrantedAuthority("ROLE_" + user.role.name())));
                        SecurityContextHolder.getContext().setAuthentication(auth);
                    }
                } catch (ApiException e) {
                    // For example a sign-in from an email domain that is not allowed
                    response.setStatus(e.getStatus().value());
                    response.setContentType("application/json");
                    response.getWriter().write("{\"success\":false,\"message\":\"" + e.getMessage().replace("\"", "'") + "\"}");
                    return;
                }
            }
        }
        chain.doFilter(request, response);
    }
}
