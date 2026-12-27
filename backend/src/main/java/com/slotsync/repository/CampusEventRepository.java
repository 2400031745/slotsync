package com.slotsync.repository;

import com.slotsync.entity.CampusEvent;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CampusEventRepository extends JpaRepository<CampusEvent, Long> {

    @EntityGraph(attributePaths = {"club", "resource", "organizer", "booking"})
    List<CampusEvent> findByStatusOrderByEventDateAscStartTimeAsc(String status);

    @EntityGraph(attributePaths = {"club", "resource", "organizer", "booking"})
    Optional<CampusEvent> findByBookingId(Long bookingId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(attributePaths = {"club", "resource", "organizer", "booking"})
    @Query("SELECT e FROM CampusEvent e WHERE e.id = :id")
    Optional<CampusEvent> findByIdForUpdate(@Param("id") Long id);

    List<CampusEvent> findByResourceBuildingIgnoreCaseAndStatus(String building, String status);
}
