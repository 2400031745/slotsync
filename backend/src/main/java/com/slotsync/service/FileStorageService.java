package com.slotsync.service;

import com.slotsync.config.SlotSyncProperties;
import com.slotsync.entity.UploadedImage;
import com.slotsync.exception.BadRequestException;
import com.slotsync.repository.UploadedImageRepository;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Iterator;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Validates and persists uploaded resource images in MySQL (`uploaded_images`)
 * so photos survive stateless Railway container restarts/redeploys.
 * Falls back to local disk for any legacy uploaded filename.
 */
@Service
@RequiredArgsConstructor
public class FileStorageService {

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("jpg", "jpeg", "png", "webp");
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of("image/jpeg", "image/png", "image/webp");
    private static final long MAX_BYTES = 5L * 1024L * 1024L;
    private static final int MAX_DIMENSION = 4096;

    private final SlotSyncProperties properties;
    private final UploadedImageRepository uploadedImageRepository;
    private Path uploadRoot;

    public record StoredImage(String contentType, org.springframework.core.io.Resource resource) {}

    @PostConstruct
    void init() throws IOException {
        this.uploadRoot = Paths.get(properties.getUpload().getDir()).toAbsolutePath().normalize();
        Files.createDirectories(uploadRoot);
    }

    @Transactional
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

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new BadRequestException("Failed to read uploaded image.");
        }
        if (bytes.length > MAX_BYTES) {
            throw new BadRequestException("Image size must not exceed 5 MB.");
        }

        String detectedType = detectAndValidateImage(bytes, ext);
        String safeExt = switch (detectedType) {
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            default -> "jpg";
        };
        String safeFileName = UUID.randomUUID() + "." + safeExt;

        uploadedImageRepository.save(UploadedImage.builder()
                .filename(safeFileName)
                .contentType(detectedType)
                .sizeBytes(bytes.length)
                .data(bytes)
                .build());

        return "/api/uploads/" + safeFileName;
    }

    @Transactional(readOnly = true)
    public StoredImage loadImage(String filename) {
        if (filename == null || filename.contains("..") || filename.contains("/") || filename.contains("\\")) {
            throw new BadRequestException("Invalid file name.");
        }
        Optional<UploadedImage> dbImage = uploadedImageRepository.findById(filename);
        if (dbImage.isPresent()) {
            UploadedImage img = dbImage.get();
            return new StoredImage(img.getContentType(), new ByteArrayResource(img.getData()));
        }
        Path target = uploadRoot.resolve(filename).normalize();
        if (!target.startsWith(uploadRoot) || !Files.exists(target)) {
            return null;
        }
        try {
            String type = filename.endsWith(".png") ? "image/png"
                    : (filename.endsWith(".webp") ? "image/webp" : "image/jpeg");
            return new StoredImage(type, new UrlResource(target.toUri()));
        } catch (MalformedURLException ex) {
            return null;
        }
    }

    private String detectAndValidateImage(byte[] bytes, String ext) {
        String detected = detectMagicMime(bytes);
        if (detected == null) {
            throw new BadRequestException("Uploaded file does not match a valid JPEG, PNG, or WebP signature.");
        }
        boolean extMatches = (detected.equals("image/png") && ext.equals("png"))
                || (detected.equals("image/webp") && ext.equals("webp"))
                || (detected.equals("image/jpeg") && (ext.equals("jpg") || ext.equals("jpeg")));
        if (!extMatches) {
            throw new BadRequestException("Image extension does not match its actual file format.");
        }
        if (detected.equals("image/png") || detected.equals("image/jpeg")) {
            validateImageDimensions(bytes);
        }
        return detected;
    }

    private String detectMagicMime(byte[] bytes) {
        if (bytes.length >= 8
                && (bytes[0] & 0xFF) == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47
                && bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A) {
            return "image/png";
        }
        if (bytes.length >= 3
                && (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        if (bytes.length >= 12
                && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P') {
            return "image/webp";
        }
        return null;
    }

    private void validateImageDimensions(byte[] bytes) {
        try (ImageInputStream iis = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            if (iis == null) {
                throw new BadRequestException("Invalid or corrupted image stream.");
            }
            Iterator<ImageReader> readers = ImageIO.getImageReaders(iis);
            if (!readers.hasNext()) {
                throw new BadRequestException("Unsupported or corrupted image file.");
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(iis, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width <= 0 || height <= 0 || width > MAX_DIMENSION || height > MAX_DIMENSION) {
                    throw new BadRequestException("Image dimensions must be between 1x1 and "
                            + MAX_DIMENSION + "x" + MAX_DIMENSION + " pixels.");
                }
            } finally {
                reader.dispose();
            }
        } catch (BadRequestException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new BadRequestException("Uploaded image appears corrupted or malformed.");
        }
    }
}
