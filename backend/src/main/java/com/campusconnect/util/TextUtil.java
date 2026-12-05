package com.campusconnect.util;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/** Small helpers for cleaning user supplied text. */
public final class TextUtil {

    private static final Pattern SCRIPT_BLOCKS = Pattern.compile("(?is)<(script|style)[^>]*>.*?</\\1\\s*>");
    private static final Pattern HTML_TAGS = Pattern.compile("<[^>]*>");
    private static final Pattern CONTROL = Pattern.compile("[\\p{Cntrl}&&[^\\r\\n\\t]]");

    private TextUtil() {
    }

    /** Removes HTML tags and control characters. React escapes output too, this is defence in depth. */
    public static String clean(String input) {
        if (input == null) {
            return null;
        }
        String s = SCRIPT_BLOCKS.matcher(input).replaceAll("");
        s = HTML_TAGS.matcher(s).replaceAll("");
        s = CONTROL.matcher(s).replaceAll("");
        s = s.replace("javascript:", "").replace("JAVASCRIPT:", "");
        return s.trim();
    }

    /** Cleans every entry, drops blanks and duplicates (case-insensitive) while keeping order. */
    public static List<String> cleanList(List<String> input) {
        if (input == null) {
            return new ArrayList<>();
        }
        LinkedHashSet<String> seen = new LinkedHashSet<>();
        List<String> out = new ArrayList<>();
        for (String raw : input) {
            String v = clean(raw);
            if (v != null && !v.isBlank() && seen.add(v.toLowerCase(Locale.ROOT))) {
                out.add(v);
            }
        }
        return out;
    }

    /** Only http and https links are accepted for user supplied URLs. */
    public static String safeUrl(String url) {
        String v = clean(url);
        if (v == null || v.isBlank()) {
            return null;
        }
        String lower = v.toLowerCase(Locale.ROOT);
        if (lower.startsWith("https://") || lower.startsWith("http://") || lower.startsWith("/api/files/")) {
            return v;
        }
        return null;
    }

    public static List<String> safeUrls(List<String> urls) {
        List<String> out = new ArrayList<>();
        if (urls != null) {
            for (String u : urls) {
                String s = safeUrl(u);
                if (s != null) {
                    out.add(s);
                }
            }
        }
        return out;
    }

    public static String lower(String s) {
        return s == null ? "" : s.toLowerCase(Locale.ROOT).trim();
    }
}
