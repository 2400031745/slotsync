package com.slotsync.repository;

import com.slotsync.entity.PasswordResetOtp;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface PasswordResetOtpRepository extends JpaRepository<PasswordResetOtp, Long> {
    Optional<PasswordResetOtp> findTopByEmailIgnoreCaseAndUsedFalseOrderByCreatedAtDesc(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT r FROM PasswordResetOtp r
        WHERE LOWER(r.email) = LOWER(:email) AND r.used = false
        ORDER BY r.createdAt DESC
    """)
    java.util.List<PasswordResetOtp> findActiveByEmailForUpdate(@Param("email") String email);

    long countByEmailIgnoreCaseAndCreatedAtAfter(String email, Instant since);

    Optional<PasswordResetOtp> findTopByEmailIgnoreCaseOrderByCreatedAtDesc(String email);
}
