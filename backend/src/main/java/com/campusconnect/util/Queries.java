package com.campusconnect.util;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/** Helpers for building safe MongoDB regex filters from user input. */
public final class Queries {
    private Queries() {
    }

    /** "contains" match, case-insensitive. User text is quoted so it can never act as a regex. */
    public static Pattern contains(String text) {
        return Pattern.compile(Pattern.quote(text.trim()), Pattern.CASE_INSENSITIVE);
    }

    /** Whole-value match, case-insensitive. */
    public static Pattern exact(String text) {
        return Pattern.compile("^" + Pattern.quote(text.trim()) + "$", Pattern.CASE_INSENSITIVE);
    }

    public static List<Pattern> exactAll(List<String> values) {
        List<Pattern> out = new ArrayList<>();
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                out.add(exact(v));
            }
        }
        return out;
    }

    /** Splits "react, java" into ["react", "java"]. */
    public static List<String> splitCsv(String csv) {
        List<String> out = new ArrayList<>();
        if (csv != null) {
            for (String part : csv.split(",")) {
                if (!part.isBlank()) {
                    out.add(part.trim());
                }
            }
        }
        return out;
    }

    public static int clampSize(int size) {
        return Math.min(Math.max(size, 1), 50);
    }
}
