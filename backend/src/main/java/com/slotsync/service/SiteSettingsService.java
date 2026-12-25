package com.slotsync.service;

import com.slotsync.config.SlotSyncProperties;
import com.slotsync.dto.dev.DevDtos.SiteSettingDto;
import com.slotsync.entity.SiteSetting;
import com.slotsync.entity.User;
import com.slotsync.repository.SiteSettingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class SiteSettingsService {

    private final SiteSettingRepository siteSettingRepository;
    private final SlotSyncProperties properties;
    private final AuditLogService auditLogService;

    @Transactional(readOnly = true)
    public Map<String, String> getPublicConfigMap() {
        Map<String, String> map = new LinkedHashMap<>();
        for (SiteSetting s : siteSettingRepository.findByIsPublicTrueOrderByCategoryAscKeyAsc()) {
            map.put(s.getKey(), s.getValue() != null ? s.getValue() : "");
        }
        return map;
    }

    @Transactional(readOnly = true)
    public List<SiteSettingDto> getAllSettings() {
        return siteSettingRepository.findAllByOrderByCategoryAscKeyAsc().stream()
                .map(s -> new SiteSettingDto(
                        s.getKey(), s.getValue(), s.getCategory(), s.getDescription(),
                        s.isPublic(), s.getUpdatedAt()))
                .toList();
    }

    @Transactional
    public List<SiteSettingDto> updateSettings(Map<String, String> updates, User dev, String ipAddress) {
        if (updates == null || updates.isEmpty()) {
            return getAllSettings();
        }
        for (Map.Entry<String, String> entry : updates.entrySet()) {
            String key = entry.getKey() != null ? entry.getKey().trim() : "";
            if (key.isEmpty() || key.length() > 80) continue;
            String val = entry.getValue() != null ? entry.getValue().trim() : "";

            SiteSetting setting = siteSettingRepository.findById(key).orElseGet(() ->
                    SiteSetting.builder()
                            .key(key)
                            .category("CUSTOM")
                            .description("Custom site setting created by DEV")
                            .isPublic(false)
                            .build()
            );
            setting.setValue(val);
            setting.setUpdatedBy(dev);
            siteSettingRepository.save(setting);
        }

        auditLogService.record(dev, "SITE_SETTINGS_UPDATED", "SITE_CONFIG", "global",
                "Updated keys: " + String.join(", ", updates.keySet()), ipAddress);
        return getAllSettings();
    }

    @Transactional(readOnly = true)
    public boolean isBooleanEnabled(String key, boolean fallback) {
        return siteSettingRepository.findById(key)
                .map(s -> "true".equalsIgnoreCase(s.getValue()) || "1".equals(s.getValue()))
                .orElse(fallback);
    }

    @Transactional(readOnly = true)
    public int getIntSetting(String key, int fallback, int min, int max) {
        return siteSettingRepository.findById(key)
                .map(s -> {
                    try {
                        int parsed = Integer.parseInt(s.getValue().trim());
                        return Math.max(min, Math.min(max, parsed));
                    } catch (Exception ex) {
                        return fallback;
                    }
                })
                .orElse(fallback);
    }

    @Transactional(readOnly = true)
    public String getStringSetting(String key, String fallback) {
        return siteSettingRepository.findById(key)
                .map(s -> s.getValue() != null && !s.getValue().isBlank() ? s.getValue() : fallback)
                .orElse(fallback);
    }

    public int getOfferExpiryMinutes() {
        return getIntSetting("waitlist_offer_expiry_minutes",
                Math.max(1, properties.getWaitlist().getOfferExpiryMinutes()), 1, 1440);
    }

    public int getReminderLeadMinutes() {
        return getIntSetting("booking_reminder_minutes",
                Math.max(5, properties.getBooking().getReminderMinutes()), 5, 1440);
    }
}
