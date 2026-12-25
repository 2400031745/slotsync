package com.slotsync.repository;

import com.slotsync.entity.BlockedSlot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface BlockedSlotRepository extends JpaRepository<BlockedSlot, Long> {

    @Query("""
        SELECT b FROM BlockedSlot b
        WHERE b.resource.id = :resourceId
          AND b.startDateTime < :windowEnd
          AND b.endDateTime > :windowStart
        ORDER BY b.startDateTime ASC
    """)
    List<BlockedSlot> findOverlapping(
            @Param("resourceId") Long resourceId,
            @Param("windowStart") LocalDateTime windowStart,
            @Param("windowEnd") LocalDateTime windowEnd
    );

    List<BlockedSlot> findByResourceIdOrderByStartDateTimeAsc(Long resourceId);

    @Query("""
        SELECT b FROM BlockedSlot b
        WHERE b.startDateTime < :windowEnd
          AND b.endDateTime > :windowStart
        ORDER BY b.startDateTime ASC
    """)
    List<BlockedSlot> findAllOverlapping(
            @Param("windowStart") LocalDateTime windowStart,
            @Param("windowEnd") LocalDateTime windowEnd
    );
}
