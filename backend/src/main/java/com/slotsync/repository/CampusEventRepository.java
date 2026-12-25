package com.slotsync.repository;

import com.slotsync.entity.CampusEvent;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CampusEventRepository extends JpaRepository<CampusEvent, Long> {

    @EntityGraph(attributePaths = {"club", "resource", "organizer", "booking"})
    List<CampusEvent> findByStatusOrderByEventDateAscStartTimeAsc(String status);

    @EntityGraph(attributePaths = {"club", "resource", "organizer", "booking"})
    Optional<CampusEvent> findByBookingId(Long bookingId);

    List<CampusEvent> findByResourceBuildingIgnoreCaseAndStatus(String building, String status);
}
