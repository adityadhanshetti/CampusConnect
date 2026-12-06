package com.campusconnect.service;

import static org.junit.jupiter.api.Assertions.*;

import com.campusconnect.dto.MiscDtos.FileResponse;
import com.campusconnect.exception.ApiException;
import java.nio.file.Path;
import java.util.TreeMap;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class FileStorageServiceTest {

    @TempDir
    Path tempDir;

    @Test
    void resolvesCloudinaryUrlAndFallsBackToDiscreteCredentials() {
        var fromUrl = FileStorageService.resolveCredentials(
                "cloudinary://123456789:my_secret_key@my_cloud", "", "", "");
        assertTrue(fromUrl.isValid());
        assertEquals("my_cloud", fromUrl.cloudName());
        assertEquals("123456789", fromUrl.apiKey());
        assertEquals("my_secret_key", fromUrl.apiSecret());

        var discrete = FileStorageService.resolveCredentials(
                "", "other_cloud", "key_1", "sec_1");
        assertTrue(discrete.isValid());
        assertEquals("other_cloud", discrete.cloudName());
        assertEquals("key_1", discrete.apiKey());
        assertEquals("sec_1", discrete.apiSecret());

        var empty = FileStorageService.resolveCredentials("", "", "", "");
        assertFalse(empty.isValid());
    }

    @Test
    void generatesValidCloudinarySha1Signature() {
        TreeMap<String, String> params = new TreeMap<>();
        params.put("folder", "campusconnect/images");
        params.put("public_id", "sample-id");
        params.put("timestamp", "1700000000");

        String sig = FileStorageService.sign(params, "abcd");
        assertEquals(40, sig.length());
        assertEquals(FileStorageService.sign(params, "abcd"), sig);
        assertNotEquals(FileStorageService.sign(params, "different"), sig);
    }

    @Test
    void rejectsSpoofedImageAndStoresValidPngLocallyWhenUnconfigured() throws Exception {
        FileStorageService service = new FileStorageService(
                tempDir.toString(),
                new FileStorageService.CloudinaryCredentials("", "", ""),
                "campusconnect",
                RestClient.builder().requestFactory(new SimpleClientHttpRequestFactory()).build());
        assertFalse(service.isCloudinaryEnabled());

        MockMultipartFile fakePng = new MockMultipartFile(
                "file", "evil.png", "image/png", "#!/bin/sh\necho pwned".getBytes());
        assertThrows(ApiException.class, () -> service.store(fakePng, true));

        byte[] pngHeader = new byte[]{(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
        MockMultipartFile validPng = new MockMultipartFile("file", "avatar.png", "image/png", pngHeader);
        FileResponse res = service.store(validPng, true);
        assertTrue(res.url().startsWith("/api/files/"));
        assertTrue(res.url().endsWith(".png"));
        assertEquals("avatar.png", res.name());
    }

    @Test
    void uploadsImagesAndRawDocsToCloudinaryWhenConfigured() throws Exception {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.cloudinary.com/v1_1");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        FileStorageService service = new FileStorageService(
                tempDir.toString(),
                new FileStorageService.CloudinaryCredentials("my_cloud", "key_1", "sec_1"),
                "campusconnect",
                builder.build());
        assertTrue(service.isCloudinaryEnabled());

        server.expect(requestTo("https://api.cloudinary.com/v1_1/my_cloud/image/upload"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"secure_url\":\"https://res.cloudinary.com/my_cloud/image/upload/v1/campusconnect/images/123.png\"}",
                        MediaType.APPLICATION_JSON));

        server.expect(requestTo("https://api.cloudinary.com/v1_1/my_cloud/raw/upload"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"secure_url\":\"https://res.cloudinary.com/my_cloud/raw/upload/v1/campusconnect/files/456.pdf\"}",
                        MediaType.APPLICATION_JSON));

        byte[] pngHeader = new byte[]{(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
        FileResponse img = service.store(new MockMultipartFile("file", "photo.png", "image/png", pngHeader), true);
        assertEquals("https://res.cloudinary.com/my_cloud/image/upload/v1/campusconnect/images/123.png", img.url());

        FileResponse doc = service.store(new MockMultipartFile("file", "notes.pdf", "application/pdf", "%PDF-1.7".getBytes()), false);
        assertEquals("https://res.cloudinary.com/my_cloud/raw/upload/v1/campusconnect/files/456.pdf", doc.url());

        server.verify();
    }
}
