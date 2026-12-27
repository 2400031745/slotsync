package com.slotsync.repository;

import com.slotsync.entity.PendingRegistration;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface PendingRegistrationRepository extends JpaRepository<PendingRegistration, Long> {
    @EntityGraph(attributePaths = {"department"})
    Optional<PendingRegistration> findByEmailIgnoreCase(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(attributePaths = {"department"})
    @Query("SELECT p FROM PendingRegistration p WHERE LOWER(p.email) = LOWER(:email)")
    Optional<PendingRegistration> findByEmailForUpdate(@Param("email") String email);

    void deleteByEmailIgnoreCase(String email);
}
