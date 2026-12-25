package com.slotsync.repository;

import com.slotsync.entity.PendingRegistration;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PendingRegistrationRepository extends JpaRepository<PendingRegistration, Long> {
    @EntityGraph(attributePaths = {"department"})
    Optional<PendingRegistration> findByEmailIgnoreCase(String email);
    void deleteByEmailIgnoreCase(String email);
}
