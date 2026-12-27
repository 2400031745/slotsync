package com.slotsync.controller;

import com.slotsync.dto.common.ApiResponse;
import com.slotsync.dto.common.PageResponse;
import com.slotsync.dto.resource.ResourceDtos.*;
import com.slotsync.entity.ResourceStatus;
import com.slotsync.service.FileStorageService;
import com.slotsync.service.ResourceService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Tag(name = "Resources")
public class ResourceController {

    private final ResourceService resourceService;
    private final FileStorageService fileStorageService;

    @GetMapping("/resources")
    public ApiResponse<PageResponse<ResourceDto>> listResources(
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String categorySlug,
            @RequestParam(required = false) String building,
            @RequestParam(required = false) Integer minCapacity,
            @RequestParam(required = false) ResourceStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(defaultValue = "name") String sortBy,
            @RequestParam(defaultValue = "asc") String sortDir
    ) {
        return ApiResponse.ok(resourceService.searchResources(
                categoryId, categorySlug, building, minCapacity, status, search, page, size, sortBy, sortDir));
    }

    @GetMapping("/resources/{id}")
    public ApiResponse<ResourceDetailDto> getResource(@PathVariable Long id) {
        return ApiResponse.ok(resourceService.getResourceDetail(id));
    }

    @GetMapping("/resources/{id}/availability")
    public ApiResponse<AvailabilityResponseDto> getAvailability(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ApiResponse.ok(resourceService.getAvailability(id, date));
    }

    @GetMapping("/meta/categories")
    public ApiResponse<List<CategoryDto>> categories() {
        return ApiResponse.ok(resourceService.getCategories());
    }

    @GetMapping("/meta/departments")
    public ApiResponse<List<DepartmentDto>> departments() {
        return ApiResponse.ok(resourceService.getDepartments());
    }

    @GetMapping("/meta/buildings")
    public ApiResponse<List<String>> buildings() {
        return ApiResponse.ok(resourceService.getBuildings());
    }

    @GetMapping("/uploads/{filename}")
    public ResponseEntity<org.springframework.core.io.Resource> serveUpload(@PathVariable String filename) {
        FileStorageService.StoredImage stored = fileStorageService.loadImage(filename);
        if (stored == null) {
            return ResponseEntity.notFound().build();
        }
        MediaType type = MediaType.parseMediaType(stored.contentType());
        return ResponseEntity.ok()
                .contentType(type)
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Disposition", "inline; filename=\"" + filename.replaceAll("[^a-zA-Z0-9._-]", "") + "\"")
                .cacheControl(CacheControl.maxAge(1, TimeUnit.DAYS))
                .body(stored.resource());
    }
}
