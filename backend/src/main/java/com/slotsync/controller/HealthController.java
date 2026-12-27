package com.slotsync.controller;

import com.slotsync.dto.common.ApiResponse;
import com.slotsync.entity.ResourceStatus;
import com.slotsync.entity.SchedulerLock;
import com.slotsync.repository.BookingRepository;
import com.slotsync.repository.DepartmentRepository;
import com.slotsync.repository.ResourceCategoryRepository;
import com.slotsync.repository.ResourceRepository;
import com.slotsync.service.SchedulerLockService;
import com.slotsync.service.SiteSettingsService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.info.BuildProperties;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Tag(name = "Health & Metadata")
public class HealthController {

    private final ResourceRepository resourceRepository;
    private final ResourceCategoryRepository categoryRepository;
    private final DepartmentRepository departmentRepository;
    private final BookingRepository bookingRepository;
    private final SiteSettingsService siteSettingsService;
    private final SchedulerLockService schedulerLockService;
    private final JdbcTemplate jdbcTemplate;
    private final ObjectProvider<BuildProperties> buildPropertiesProvider;

    @GetMapping("/health")
    public ApiResponse<Map<String, Object>> health() {
        BuildProperties bp = buildPropertiesProvider.getIfAvailable();
        String commit = firstNonBlank(
                System.getenv("RAILWAY_GIT_COMMIT_SHA"),
                System.getenv("GIT_COMMIT_SHA"),
                "local"
        );
        if (commit.length() > 12 && !"local".equals(commit)) {
            commit = commit.substring(0, 12);
        }

        Map<String, Object> info = new LinkedHashMap<>();
        info.put("status", "UP");
        info.put("service", "slotsync-backend");
        info.put("version", bp != null ? bp.getVersion() : "1.0.0");
        info.put("commitSha", commit);
        info.put("buildTime", bp != null && bp.getTime() != null ? bp.getTime().toString() : null);
        info.put("timezone", "Asia/Kolkata");
        info.put("timestamp", Instant.now().toString());
        return ApiResponse.ok("SlotSync API is healthy", info);
    }

    /**
     * Deep readiness endpoint verifying DB connectivity, applied Flyway migration version/count,
     * and scheduler lease heartbeats without exposing secrets, JDBC URLs, or stack traces.
     */
    @GetMapping("/ready")
    public ResponseEntity<ApiResponse<Map<String, Object>>> ready() {
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("service", "slotsync-backend");
        details.put("timestamp", Instant.now().toString());

        boolean dbUp = false;
        try {
            Integer one = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            dbUp = Integer.valueOf(1).equals(one);
        } catch (Exception ignored) {
            dbUp = false;
        }
        details.put("database", dbUp ? "UP" : "DOWN");

        if (!dbUp) {
            details.put("status", "DOWN");
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(ApiResponse.error("Database is not reachable.", details));
        }

        try {
            Map<String, Object> mig = new LinkedHashMap<>();
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                    "SELECT version, description FROM flyway_schema_history WHERE success = TRUE ORDER BY installed_rank DESC");
            mig.put("appliedCount", rows.size());
            mig.put("latestVersion", rows.isEmpty() ? "unknown" : String.valueOf(rows.get(0).get("version")));
            details.put("migrations", mig);
        } catch (Exception ignored) {
            details.put("migrations", Map.of("appliedCount", -1, "latestVersion", "unknown"));
        }

        try {
            List<Map<String, Object>> schedulers = schedulerLockService.findAll().stream()
                    .map(this::toHeartbeatMap)
                    .toList();
            details.put("schedulers", schedulers);
        } catch (Exception ignored) {
            details.put("schedulers", List.of());
        }

        details.put("status", "UP");
        return ResponseEntity.ok(ApiResponse.ok("SlotSync API is ready", details));
    }

    @GetMapping("/meta/stats")
    public ApiResponse<Map<String, Long>> publicStats() {
        return ApiResponse.ok(Map.of(
                "activeResources", resourceRepository.countByStatus(ResourceStatus.ACTIVE),
                "categories", categoryRepository.count(),
                "departments", departmentRepository.count(),
                "totalBookings", bookingRepository.count()
        ));
    }

    @GetMapping("/meta/site-config")
    public ApiResponse<Map<String, String>> siteConfig() {
        return ApiResponse.ok(siteSettingsService.getPublicConfigMap());
    }

    private Map<String, Object> toHeartbeatMap(SchedulerLock lock) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("job", lock.getJobName());
        m.put("lastStatus", lock.getLastStatus());
        m.put("lastRunAt", lock.getLastRunAt() != null ? lock.getLastRunAt().toString() : null);
        return m;
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v.trim();
            }
        }
        return "unknown";
    }
}
