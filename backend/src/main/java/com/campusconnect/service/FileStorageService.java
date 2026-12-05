package com.campusconnect.service;

import com.campusconnect.dto.MiscDtos.FileResponse;
import com.campusconnect.exception.ApiException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.PathResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Safe local file storage. Files are renamed to random UUIDs, the type is checked against an allow list and,
 * for images and PDFs, against the real file signature, so a renamed script can never be stored or served as an image.
 */
@Service
public class FileStorageService {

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

    public FileStorageService(@Value("${app.upload.dir}") String dir) throws IOException {
        this.root = Paths.get(dir).toAbsolutePath().normalize();
        Files.createDirectories(root);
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
        try (InputStream in = file.getInputStream()) {
            byte[] head = in.readNBytes(16);
            if (!signatureMatches(ext, head)) {
                throw ApiException.badRequest("The file content does not match its extension");
            }
            String name = UUID.randomUUID() + "." + ext;
            Path target = root.resolve(name).normalize();
            if (!target.startsWith(root)) {
                throw ApiException.badRequest("Invalid file name");
            }
            try (InputStream again = file.getInputStream()) {
                Files.copy(again, target, StandardCopyOption.REPLACE_EXISTING);
            }
            return new FileResponse("/api/files/" + name, cleanDisplayName(original), file.getSize());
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
}
