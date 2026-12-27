package com.slotsync.repository;

import com.slotsync.entity.Booking;
import com.slotsync.entity.BookingStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    @EntityGraph(attributePaths = {"resource", "resource.category", "user", "user.department"})
    Optional<Booking> findWithDetailsById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(attributePaths = {"resource", "resource.category", "user", "user.department"})
    @Query("SELECT b FROM Booking b WHERE b.id = :id")
    Optional<Booking> findByIdForUpdate(@Param("id") Long id);

    @EntityGraph(attributePaths = {"resource", "resource.category", "user"})
    Optional<Booking> findByBookingReferenceIgnoreCase(String bookingReference);

    @EntityGraph(attributePaths = {"resource", "resource.category", "user"})
    Optional<Booking> findByQrToken(String qrToken);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(attributePaths = {"resource", "resource.category", "user"})
    @Query("SELECT b FROM Booking b WHERE b.qrToken = :qrToken")
    Optional<Booking> findByQrTokenForUpdate(@Param("qrToken") String qrToken);

    @Query("""
        SELECT b FROM Booking b
        WHERE b.resource.id = :resourceId
          AND b.status IN :statuses
          AND b.startDateTime < :windowEnd
          AND b.endDateTime > :windowStart
        ORDER BY b.startDateTime ASC
    """)
    List<Booking> findOverlappingByStatuses(
            @Param("resourceId") Long resourceId,
            @Param("statuses") Collection<BookingStatus> statuses,
            @Param("windowStart") LocalDateTime windowStart,
            @Param("windowEnd") LocalDateTime windowEnd
    );

    @EntityGraph(attributePaths = {"resource", "resource.category", "user"})
    @Query("""
        SELECT b FROM Booking b
        WHERE b.user.id = :userId
          AND (:statuses IS NULL OR b.status IN :statuses)
          AND (:fromDate IS NULL OR b.bookingDate >= :fromDate)
          AND (:toDate IS NULL OR b.bookingDate <= :toDate)
        ORDER BY b.startDateTime DESC
    """)
    Page<Booking> findUserBookings(
            @Param("userId") Long userId,
            @Param("statuses") Collection<BookingStatus> statuses,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            Pageable pageable
    );

    @EntityGraph(attributePaths = {"resource", "resource.category", "user", "user.department"})
    @Query("""
        SELECT b FROM Booking b
        WHERE (:status IS NULL OR b.status = :status)
          AND (:resourceId IS NULL OR b.resource.id = :resourceId)
          AND (:userId IS NULL OR b.user.id = :userId)
          AND (:fromDate IS NULL OR b.bookingDate >= :fromDate)
          AND (:toDate IS NULL OR b.bookingDate <= :toDate)
          AND (:search IS NULL OR LOWER(b.bookingReference) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(b.user.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(b.user.email) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(b.resource.name) LIKE LOWER(CONCAT('%', :search, '%')))
    """)
    Page<Booking> searchAllBookings(
            @Param("status") BookingStatus status,
            @Param("resourceId") Long resourceId,
            @Param("userId") Long userId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            @Param("search") String search,
            Pageable pageable
    );

    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.resource r
        JOIN FETCH b.user u
        WHERE b.status IN :statuses
          AND b.startDateTime >= :windowStart
          AND b.startDateTime <= :windowEnd
          AND b.reminderSentAt IS NULL
    """)
    List<Booking> findPendingReminders(
            @Param("statuses") Collection<BookingStatus> statuses,
            @Param("windowStart") LocalDateTime windowStart,
            @Param("windowEnd") LocalDateTime windowEnd
    );

    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.resource r
        JOIN FETCH b.user u
        WHERE b.status IN :statuses
          AND b.startDateTime >= :windowStart
          AND b.startDateTime <= :windowEnd
          AND b.reminder24hSentAt IS NULL
    """)
    List<Booking> findPending24hReminders(
            @Param("statuses") Collection<BookingStatus> statuses,
            @Param("windowStart") LocalDateTime windowStart,
            @Param("windowEnd") LocalDateTime windowEnd
    );

    @Query("""
        SELECT COUNT(b) > 0 FROM Booking b
        WHERE b.user.id = :userId
          AND b.resource.id = :resourceId
          AND b.status IN :statuses
          AND b.startDateTime < :windowEnd
          AND b.endDateTime > :windowStart
    """)
    boolean existsUserOverlapOnResource(
            @Param("userId") Long userId,
            @Param("resourceId") Long resourceId,
            @Param("statuses") Collection<BookingStatus> statuses,
            @Param("windowStart") LocalDateTime windowStart,
            @Param("windowEnd") LocalDateTime windowEnd
    );

    @Query("""
        SELECT b FROM Booking b
        WHERE b.resource.id = :resourceId
          AND b.status IN :statuses
          AND b.endDateTime > :after
        ORDER BY b.startDateTime ASC
    """)
    List<Booking> findFutureByResourceAndStatuses(
            @Param("resourceId") Long resourceId,
            @Param("statuses") Collection<BookingStatus> statuses,
            @Param("after") LocalDateTime after
    );

    @Query("""
        SELECT b FROM Booking b
        WHERE b.status = :status
          AND b.endDateTime < :cutoff
    """)
    List<Booking> findEndedByStatus(
            @Param("status") BookingStatus status,
            @Param("cutoff") LocalDateTime cutoff
    );

    @Query("""
        SELECT b FROM Booking b
        WHERE b.status = 'CONFIRMED'
          AND b.checkedInAt IS NULL
          AND b.startDateTime < :noShowCutoff
    """)
    List<Booking> findNoShowCandidates(@Param("noShowCutoff") LocalDateTime noShowCutoff);

    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.resource r
        WHERE b.bookingDate >= :fromDate
          AND b.bookingDate <= :toDate
        ORDER BY b.startDateTime ASC
    """)
    List<Booking> findInDateRange(
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate
    );

    long countByUserId(Long userId);

    long countByUserIdAndStatusIn(Long userId, Collection<BookingStatus> statuses);

    long countByUserIdAndStatusInAndStartDateTimeAfter(
            Long userId,
            Collection<BookingStatus> statuses,
            LocalDateTime after
    );

    long countByUserIdAndStatusInAndStartDateTimeLessThanEqualAndEndDateTimeGreaterThanEqual(
            Long userId,
            Collection<BookingStatus> statuses,
            LocalDateTime now1,
            LocalDateTime now2
    );

    long countByStatus(BookingStatus status);

    long countByStatusIn(Collection<BookingStatus> statuses);

    @EntityGraph(attributePaths = {"resource", "resource.category", "user"})
    List<Booking> findTop5ByUserIdAndStatusInAndStartDateTimeAfterOrderByStartDateTimeAsc(
            Long userId,
            Collection<BookingStatus> statuses,
            LocalDateTime after
    );

    @EntityGraph(attributePaths = {"resource", "resource.category", "user"})
    List<Booking> findTop8ByUserIdOrderByUpdatedAtDesc(Long userId);
}
