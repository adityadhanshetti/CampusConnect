package com.campusconnect.dto;

import com.campusconnect.enums.Role;

public final class AuthDtos {
    private AuthDtos() {
    }

    /** The signed-in account. {@code onboarded} is false until a student has entered college, department, year and roll number. */
    public record UserSummary(String id, String email, String fullName, Role role, String college,
                              String department, String academicYear, String photoUrl, boolean onboarded) {
    }
}
