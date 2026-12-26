package com.slotsync.repository;

import com.slotsync.entity.FeedbackCategory;
import com.slotsync.entity.FeedbackReport;
import com.slotsync.entity.FeedbackSeverity;
import com.slotsync.entity.FeedbackStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface FeedbackReportRepository extends JpaRepository<FeedbackReport, Long> {

    @EntityGraph(attributePaths = {"user", "respondedBy"})
    Page<FeedbackReport> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    @EntityGraph(attributePaths = {"user", "respondedBy"})
    Optional<FeedbackReport> findWithUsersById(Long id);

    @EntityGraph(attributePaths = {"user", "respondedBy"})
    @Query("""
        SELECT f FROM FeedbackReport f
        WHERE (:status IS NULL OR f.status = :status)
          AND (:category IS NULL OR f.category = :category)
          AND (:severity IS NULL OR f.severity = :severity)
          AND (:search IS NULL
               OR LOWER(f.subject) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(f.description) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(f.user.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(f.user.email) LIKE LOWER(CONCAT('%', :search, '%')))
        ORDER BY f.createdAt DESC
    """)
    Page<FeedbackReport> searchReports(
            @Param("status") FeedbackStatus status,
            @Param("category") FeedbackCategory category,
            @Param("severity") FeedbackSeverity severity,
            @Param("search") String search,
            Pageable pageable
    );

    long countByStatus(FeedbackStatus status);
}
