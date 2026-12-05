package com.campusconnect.model;

import com.campusconnect.enums.AccountStatus;
import com.campusconnect.enums.Role;
import java.time.Instant;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "users")
// Students fill these in after their first sign-in, so the rule only applies once a roll number exists
@CompoundIndex(name = "college_roll_unique_v2", def = "{'college': 1, 'rollNumber': 1}", unique = true,
        partialFilter = "{'rollNumber': {$type: 'string'}}")
public class User extends BaseDocument {
    public String fullName;
    @Indexed(unique = true)
    public String email;
    /** The Clerk user id (the "sub" of the session token). Null for demo accounts that cannot sign in. */
    @Indexed(unique = true, sparse = true)
    public String clerkId;
    public Role role = Role.STUDENT;
    public AccountStatus status = AccountStatus.ACTIVE;
    public boolean emailVerified;

    public String college;
    public String department;
    public String academicYear;
    public String rollNumber;

    public Instant lastLoginAt;
}
