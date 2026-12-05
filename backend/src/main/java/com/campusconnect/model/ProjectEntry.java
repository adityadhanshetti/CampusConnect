package com.campusconnect.model;

import java.util.ArrayList;
import java.util.List;

/** A project a student lists on their profile (small, embedded). */
public class ProjectEntry {
    public String title;
    public String description;
    public String url;
    public List<String> technologies = new ArrayList<>();
}
