package com.slotsync.service;

import com.slotsync.entity.AuditLog;
import com.slotsync.entity.User;
import com.slotsync.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    @Transactional
    public void record(User actor, String action, String entityType, String entityId,
                       String details, String ipAddress) {
        String safeDetails = details != null && details.length() > 990
                ? details.substring(0, 990) + "..."
                : details;
        AuditLog entry = AuditLog.builder()
                .actor(actor)
                .actorEmail(actor != null ? actor.getEmail() : "anonymous")
                .actorRole(actor != null ? actor.getRole().name() : "ANONYMOUS")
                .action(action)
                .entityType(entityType)
                .entityId(entityId)
                .details(safeDetails)
                .ipAddress(ipAddress)
                .build();
        auditLogRepository.save(entry);
    }

    @Transactional
    public void recordAnonymous(String email, String action, String details, String ipAddress) {
        AuditLog entry = AuditLog.builder()
                .actorEmail(email)
                .actorRole("ANONYMOUS")
                .action(action)
                .entityType("AUTH")
                .details(details)
                .ipAddress(ipAddress)
                .build();
        auditLogRepository.save(entry);
    }
}
