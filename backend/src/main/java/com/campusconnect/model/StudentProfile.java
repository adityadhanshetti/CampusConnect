package com.campusconnect.model;

import com.campusconnect.enums.AvailabilityStatus;
import com.campusconnect.enums.ExperienceLevel;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

@Document(collection = "student_profiles")
@CompoundIndex(name = "mentor_idx", def = "{'mentor': 1, 'avgRating': -1}")
public class StudentProfile extends BaseDocument {
    @Indexed(unique = true)
    @Field(targetType = FieldType.OBJECT_ID)
    public String userId;

    // Copied from the user so that listing and searching students needs no join
    public String fullName;
    public String college;
    public String department;
    public String academicYear;

    public String photoUrl;
    public String bio;
    @Indexed
    public List<String> skills = new ArrayList<>();
    public List<String> interests = new ArrayList<>();
    public List<String> technologies = new ArrayList<>();
    public ExperienceLevel experienceLevel = ExperienceLevel.BEGINNER;
    public AvailabilityStatus availability = AvailabilityStatus.AVAILABLE;
    public String github;
    public String linkedin;
    public String portfolio;
    public List<ProjectEntry> projects = new ArrayList<>();
    public List<String> achievements = new ArrayList<>();

    // Mentorship (optional)
    public boolean mentor;
    public List<String> mentorSkills = new ArrayList<>();
    public String mentorBio;

    /** True while the account is suspended: the student disappears from search and recommendations. */
    public boolean hidden;

    // Bookmarked help requests
    public List<String> savedHelpRequestIds = new ArrayList<>();

    // Reputation (maintained by ReputationService)
    public double avgRating;
    public int ratingCount;
    public int completedCollaborations;
    public List<String> badges = new ArrayList<>();
}
