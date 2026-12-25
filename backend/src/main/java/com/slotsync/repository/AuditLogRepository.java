package com.slotsync.repository;

import com.slotsync.entity.AuditLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {

    @Query("""
        SELECT a FROM AuditLog a
        WHERE (:action IS NULL OR LOWER(a.action) LIKE LOWER(CONCAT('%', :action, '%')))
          AND (:actorEmail IS NULL OR LOWER(COALESCE(a.actorEmail, '')) LIKE LOWER(CONCAT('%', :actorEmail, '%')))
          AND (:entityType IS NULL OR LOWER(COALESCE(a.entityType, '')) = LOWER(:entityType))
        ORDER BY a.createdAt DESC
    """)
    Page<AuditLog> searchLogs(
            @Param("action") String action,
            @Param("actorEmail") String actorEmail,
            @Param("entityType") String entityType,
            Pageable pageable
    );
}
