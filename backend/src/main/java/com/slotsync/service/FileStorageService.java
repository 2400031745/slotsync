package com.slotsync.service;

import com.slotsync.config.SlotSyncProperties;
import com.slotsync.exception.BadRequestException;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class FileStorageService {

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("jpg", "jpeg", "png", "webp");
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of("image/jpeg", "image/png", "image/webp");
    private static final long MAX_BYTES = 5L * 1024L * 1024L;

    private final SlotSyncProperties properties;
    private Path uploadRoot;

    @PostConstruct
    void init() throws IOException {
        this.uploadRoot = Paths.get(properties.getUpload().getDir()).toAbsolutePath().normalize();
        Files.createDirectories(uploadRoot);
    }

    public String storeImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Please select an image file to upload.");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new BadRequestException("Image size must not exceed 5 MB.");
        }
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase())) {
            throw new BadRequestException("Only JPEG, PNG, and WebP images are permitted.");
        }

        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "";
        int dot = originalName.lastIndexOf('.');
        String ext = dot >= 0 ? originalName.substring(dot + 1).toLowerCase() : "";
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new BadRequestException("Invalid image file extension.");
        }

        String safeFileName = UUID.randomUUID() + "." + (ext.equals("jpeg") ? "jpg" : ext);
        Path target = uploadRoot.resolve(safeFileName).normalize();
        if (!target.startsWith(uploadRoot)) {
            throw new BadRequestException("Invalid upload path.");
        }

        try (InputStream in = file.getInputStream()) {
            Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            return "/api/uploads/" + safeFileName;
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to save uploaded image.", ex);
        }
    }

    public org.springframework.core.io.Resource loadAsResource(String filename) {
        if (filename == null || filename.contains("..") || filename.contains("/") || filename.contains("\\")) {
            throw new BadRequestException("Invalid file name.");
        }
        Path target = uploadRoot.resolve(filename).normalize();
        if (!target.startsWith(uploadRoot) || !Files.exists(target)) {
            return null;
        }
        try {
            return new UrlResource(target.toUri());
        } catch (MalformedURLException ex) {
            return null;
        }
    }
}
