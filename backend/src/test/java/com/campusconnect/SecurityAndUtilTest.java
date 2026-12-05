package com.campusconnect;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.campusconnect.util.TextUtil;
import java.util.List;
import org.junit.jupiter.api.Test;

class SecurityAndUtilTest {

    @Test
    void cleanStripsHtmlAndControlCharacters() {
        assertEquals("hello world", TextUtil.clean("<script>alert(1)</script>hello world"));
        assertEquals("ok", TextUtil.clean("  ok\u0000 "));
        assertNotNull(TextUtil.clean("plain"));
    }

    @Test
    void onlyHttpLinksAndOwnFilesAreAcceptedAsUrls() {
        assertEquals("https://github.com/x", TextUtil.safeUrl("https://github.com/x"));
        assertEquals("/api/files/abc.png", TextUtil.safeUrl("/api/files/abc.png"));
        assertNull(TextUtil.safeUrl("javascript:alert(1)"));
        assertNull(TextUtil.safeUrl("data:text/html;base64,AAAA"));
        assertNull(TextUtil.safeUrl("ftp://example.com"));
    }

    @Test
    void cleanListDropsBlanksAndCaseInsensitiveDuplicates() {
        assertEquals(List.of("React", "Java"), TextUtil.cleanList(List.of("React", " react ", "", "Java")));
    }
}
