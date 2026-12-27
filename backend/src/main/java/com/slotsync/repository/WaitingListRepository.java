package com.slotsync.repository;

import com.slotsync.entity.WaitingListEntry;
import com.slotsync.entity.WaitingListStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface WaitingListRepository extends JpaRepository<WaitingListEntry, Long> {

    @EntityGraph(attributePaths = {"resource", "resource.category", "user", "acceptedBooking"})
    Optional<WaitingListEntry> findWithDetailsById(Long id);

    @EntityGraph(attributePaths = {"resource", "resource.category", "user", "acceptedBooking"})
    List<WaitingListEntry> findByUserIdOrderByCreatedAtDesc(Long userId);

    @EntityGraph(attributePaths = {"resource", "resource.category", "user", "acceptedBooking"})
    Page<WaitingListEntry> findByStatusOrderByPriorityScoreDescCreatedAtAscIdAsc(
            WaitingListStatus status,
            Pageable pageable
    );

    @EntityGraph(attributePaths = {"resource", "resource.category", "user", "acceptedBooking"})
    Page<WaitingListEntry> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @Query("""
        SELECT w FROM WaitingListEntry w
        JOIN FETCH w.user u
        JOIN FETCH w.resource r
        WHERE w.resource.id = :resourceId
          AND w.status = :status
          AND w.startDateTime < :windowEnd
          AND w.endDateTime > :windowStart
        ORDER BY w.priorityScore DESC, w.createdAt ASC, w.id ASC
    """)
    List<WaitingListEntry> findEligibleForWindow(
            @Param("resourceId") Long resourceId,
            @Param("status") WaitingListStatus status,
            @Param("windowStart") LocalDateTime windowStart,
            @Param("windowEnd") LocalDateTime windowEnd
    );

    @Query("""
        SELECT w FROM WaitingListEntry w
        WHERE w.resource.id = :resourceId
          AND w.status = 'OFFERED'
          AND w.offerExpiresAt > :now
          AND w.startDateTime < :windowEnd
          AND w.endDateTime > :windowStart
    """)
    List<WaitingListEntry> findActiveOffersOverlapping(
            @Param("resourceId") Long resourceId,
            @Param("now") Instant now,
            @Param("windowStart") LocalDateTime windowStart,
            @Param("windowEnd") LocalDateTime windowEnd
    );

    @Query("""
        SELECT w FROM WaitingListEntry w
        WHERE w.resource.id = :resourceId
          AND w.status = 'OFFERED'
          AND w.offerExpiresAt > :now
          AND w.endDateTime > :after
    """)
    List<WaitingListEntry> findFutureActiveOffers(
            @Param("resourceId") Long resourceId,
            @Param("now") Instant now,
            @Param("after") LocalDateTime after
    );

    @Query("""
        SELECT w FROM WaitingListEntry w
        JOIN FETCH w.resource r
        JOIN FETCH w.user u
        WHERE w.status = 'OFFERED'
          AND w.offerExpiresAt <= :now
    """)
    List<WaitingListEntry> findExpiredOffers(@Param("now") Instant now);

    boolean existsByActiveKey(String activeKey);

    long countByUserIdAndStatusIn(Long userId, Collection<WaitingListStatus> statuses);

    long countByStatus(WaitingListStatus status);
}
