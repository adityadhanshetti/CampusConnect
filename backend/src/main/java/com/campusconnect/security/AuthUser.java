package com.campusconnect.security;

import com.campusconnect.enums.Role;
import java.security.Principal;

/** The signed-in user as seen by controllers and services (never contains the password hash). */
public record AuthUser(String id, String email, String name, Role role) implements Principal {

    /** WebSocket user destinations are addressed by this name, so it is the user id. */
    @Override
    public String getName() {
        return id;
    }

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }
}
