package com.campusconnect.model;

import java.util.ArrayList;
import java.util.List;

/** A role a team still needs, for example "1 ML Developer". */
public class RoleSlot {
    public String title;
    public List<String> skills = new ArrayList<>();
    public int count = 1;
    public int filled;
}
