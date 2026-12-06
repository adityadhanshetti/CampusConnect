package com.campusconnect.service;

import com.campusconnect.dto.MiscDtos.FileResponse;
import com.campusconnect.exception.ApiException;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.io.InputStream;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.PathResource;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.multipart.MultipartFile;

/**
 * File storage service with Cloudinary primary storage and local disk fallback.
 * Files are validated by size, allow-listed extension, and magic-byte signature before storing.
 */
@Service
public class FileStorageService {

    private static final Logger log = LoggerFactory.getLogger(FileStorageService.class);
    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final Pattern SAFE_NAME = Pattern.compile("^[a-f0-9\\-]{36}\\.[a-z0-9]{2,5}$");
    private static final Set<String> IMAGES = Set.of("png", "jpg", "jpeg", "gif", "webp");
    private static final Set<String> DOCS = Set.of("pdf", "txt", "md", "docx", "pptx", "xlsx", "zip");
    private static final Map<String, String> MIME = Map.ofEntries(
            Map.entry("png", "image/png"), Map.entry("jpg", "image/jpeg"), Map.entry("jpeg", "image/jpeg"),
            Map.entry("gif", "image/gif"), Map.entry("webp", "image/webp"), Map.entry("pdf", "application/pdf"),
            Map.entry("txt", "text/plain"), Map.entry("md", "text/plain"), Map.entry("zip", "application/zip"),
            Map.entry("docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
            Map.entry("pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"),
            Map.entry("xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));

    private final Path root;
    private final String cloudName;
    private final String apiKey;
    private final String apiSecret;
    private final String folder;
    private final RestClient http;

    public record CloudinaryCredentials(String cloudName, String apiKey, String apiSecret) {
        public boolean isValid() {
            return notBlank(cloudName) && notBlank(apiKey) && notBlank(apiSecret);
        }
    }

    @Autowired
    public FileStorageService(
            @Value("${app.upload.dir:./uploads}") String dir,
            @Value("${app.cloudinary.url:}") String cloudinaryUrl,
            @Value("${app.cloudinary.cloud-name:}") String cloudName,
            @Value("${app.cloudinary.api-key:}") String apiKey,
            @Value("${app.cloudinary.api-secret:}") String apiSecret,
            @Value("${app.cloudinary.folder:campusconnect}") String folder) throws IOException {
        this(dir, resolveCredentials(cloudinaryUrl, cloudName, apiKey, apiSecret), folder,
                RestClient.builder()
                        .requestFactory(new SimpleClientHttpRequestFactory())
                        .baseUrl("https://api.cloudinary.com/v1_1")
                        .build());
    }

    FileStorageService(String dir, CloudinaryCredentials creds, String folder, RestClient http) throws IOException {
        this.root = Paths.get(dir).toAbsolutePath().normalize();
        Files.createDirectories(root);
        this.cloudName = creds.cloudName();
        this.apiKey = creds.apiKey();
        this.apiSecret = creds.apiSecret();
        this.folder = notBlank(folder) ? folder.trim().replaceAll("^/+|/+$", "") : "campusconnect";
        this.http = http;
        if (isCloudinaryEnabled()) {
            log.info("File storage configured for Cloudinary (cloud: {}, folder: {})", this.cloudName, this.folder);
        } else {
            log.warn("Cloudinary credentials not set; falling back to local file storage at {}", this.root);
        }
    }

    public boolean isCloudinaryEnabled() {
        return notBlank(cloudName) && notBlank(apiKey) && notBlank(apiSecret);
    }

    public FileResponse store(MultipartFile file, boolean imageOnly) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Choose a file to upload");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ApiException(org.springframework.http.HttpStatus.PAYLOAD_TOO_LARGE, "File is too large (5 MB maximum)");
        }
        String original = file.getOriginalFilename() == null ? "" : file.getOriginalFilename();
        int dot = original.lastIndexOf('.');
        String ext = dot < 0 ? "" : original.substring(dot + 1).toLowerCase(Locale.ROOT);
        boolean isImage = IMAGES.contains(ext);
        if (!isImage && (imageOnly || !DOCS.contains(ext))) {
            throw ApiException.badRequest(imageOnly ? "Please upload a PNG, JPG, GIF or WebP image"
                    : "This file type is not allowed. Use images, PDF, text, Office files or ZIP.");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw ApiException.badRequest("The file could not be read");
        }
        if (!signatureMatches(ext, bytes)) {
            throw ApiException.badRequest("The file content does not match its extension");
        }

        String displayName = cleanDisplayName(original);
        if (isCloudinaryEnabled()) {
            String secureUrl = uploadToCloudinary(bytes, ext, isImage, displayName);
            return new FileResponse(secureUrl, displayName, file.getSize());
        }
        return storeLocally(bytes, ext, displayName, file.getSize());
    }

    private String uploadToCloudinary(byte[] bytes, String ext, boolean isImage, String displayName) {
        String resourceType = isImage ? "image" : "raw";
        String subFolder = folder + (isImage ? "/images" : "/files");
        String uuid = UUID.randomUUID().toString();
        String publicId = isImage ? uuid : uuid + "." + ext;
        String uploadFilename = displayName.isBlank() ? uuid + "." + ext : displayName;
        long timestamp = Instant.now().getEpochSecond();

        TreeMap<String, String> paramsToSign = new TreeMap<>();
        paramsToSign.put("folder", subFolder);
        paramsToSign.put("public_id", publicId);
        paramsToSign.put("timestamp", String.valueOf(timestamp));
        String signature = sign(paramsToSign, apiSecret);

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", new ByteArrayResource(bytes) {
            @Override
            public String getFilename() {
                return uploadFilename;
            }
        });
        body.add("api_key", apiKey);
        body.add("timestamp", String.valueOf(timestamp));
        body.add("signature", signature);
        body.add("folder", subFolder);
        body.add("public_id", publicId);

        try {
            JsonNode response = http.post()
                    .uri("/{cloudName}/{resourceType}/upload", cloudName, resourceType)
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);
            String secureUrl = response == null ? null : response.path("secure_url").asText(null);
            if (!notBlank(secureUrl)) {
                throw ApiException.badRequest("Cloudinary did not return a file URL");
            }
            return secureUrl;
        } catch (RestClientException ex) {
            log.error("Cloudinary upload failed: {}", ex.getMessage());
            throw ApiException.badRequest("Could not upload file to cloud storage");
        }
    }

    private FileResponse storeLocally(byte[] bytes, String ext, String displayName, long size) {
        String name = UUID.randomUUID() + "." + ext;
        Path target = root.resolve(name).normalize();
        if (!target.startsWith(root)) {
            throw ApiException.badRequest("Invalid file name");
        }
        try (InputStream in = new java.io.ByteArrayInputStream(bytes)) {
            Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            return new FileResponse("/api/files/" + name, displayName, size);
        } catch (IOException ex) {
            throw ApiException.badRequest("The file could not be saved");
        }
    }

    public Resource load(String name) {
        if (!SAFE_NAME.matcher(name).matches()) {
            throw ApiException.notFound("File not found");
        }
        Path p = root.resolve(name).normalize();
        if (!p.startsWith(root) || !Files.isRegularFile(p)) {
            throw ApiException.notFound("File not found");
        }
        return new PathResource(p);
    }

    /** Parses CLOUDINARY_URL (cloudinary://api_key:api_secret@cloud_name) or falls back to discrete properties. */
    static CloudinaryCredentials resolveCredentials(String cloudinaryUrl, String cloudName, String apiKey, String apiSecret) {
        if (notBlank(cloudinaryUrl)) {
            String raw = cloudinaryUrl.trim();
            if (raw.toLowerCase(Locale.ROOT).startsWith("cloudinary://")) {
                String withoutScheme = raw.substring("cloudinary://".length());
                int queryIdx = withoutScheme.indexOf('?');
                if (queryIdx >= 0) {
                    withoutScheme = withoutScheme.substring(0, queryIdx);
                }
                int at = withoutScheme.lastIndexOf('@');
                if (at > 0 && at < withoutScheme.length() - 1) {
                    String userInfo = withoutScheme.substring(0, at);
                    String host = withoutScheme.substring(at + 1).replaceAll("/.*$", "").trim();
                    int colon = userInfo.indexOf(':');
                    if (colon > 0 && colon < userInfo.length() - 1 && notBlank(host)) {
                        String key = URLDecoder.decode(userInfo.substring(0, colon).trim(), StandardCharsets.UTF_8);
                        String secret = URLDecoder.decode(userInfo.substring(colon + 1).trim(), StandardCharsets.UTF_8);
                        if (notBlank(key) && notBlank(secret)) {
                            return new CloudinaryCredentials(host, key, secret);
                        }
                    }
                }
            }
            log.warn("Invalid CLOUDINARY_URL format; checking individual Cloudinary properties");
        }
        return new CloudinaryCredentials(trimOrEmpty(cloudName), trimOrEmpty(apiKey), trimOrEmpty(apiSecret));
    }

    /** Generates Cloudinary's SHA-1 hex signature from sorted key=value pairs concatenated with apiSecret. */
    static String sign(Map<String, String> sortedParams, String apiSecret) {
        StringBuilder sb = new StringBuilder();
        sortedParams.forEach((k, v) -> {
            if (notBlank(v)) {
                if (!sb.isEmpty()) {
                    sb.append('&');
                }
                sb.append(k).append('=').append(v);
            }
        });
        sb.append(apiSecret);
        try {
            byte[] digest = MessageDigest.getInstance("SHA-1").digest(sb.toString().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-1 unavailable", e);
        }
    }

    public static String contentType(String name) {
        String ext = name.substring(name.lastIndexOf('.') + 1);
        return MIME.getOrDefault(ext, "application/octet-stream");
    }

    public static boolean isImage(String name) {
        return IMAGES.contains(name.substring(name.lastIndexOf('.') + 1));
    }

    private static boolean signatureMatches(String ext, byte[] h) {
        return switch (ext) {
            case "png" -> startsWith(h, 0x89, 'P', 'N', 'G');
            case "jpg", "jpeg" -> startsWith(h, 0xFF, 0xD8, 0xFF);
            case "gif" -> startsWith(h, 'G', 'I', 'F', '8');
            case "webp" -> startsWith(h, 'R', 'I', 'F', 'F') && h.length >= 12 && h[8] == 'W' && h[9] == 'E' && h[10] == 'B' && h[11] == 'P';
            case "pdf" -> startsWith(h, '%', 'P', 'D', 'F');
            case "zip", "docx", "pptx", "xlsx" -> startsWith(h, 'P', 'K');
            case "txt", "md" -> true;
            default -> false;
        };
    }

    private static boolean startsWith(byte[] h, int... sig) {
        if (h.length < sig.length) {
            return false;
        }
        for (int i = 0; i < sig.length; i++) {
            if ((h[i] & 0xFF) != sig[i]) {
                return false;
            }
        }
        return true;
    }

    private static String cleanDisplayName(String name) {
        String n = name.replaceAll("[\\\\/]", "_").replaceAll("[\\p{Cntrl}<>\"']", "");
        return n.length() > 120 ? n.substring(0, 120) : n;
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }

    private static String trimOrEmpty(String s) {
        return s == null ? "" : s.trim();
    }
}
