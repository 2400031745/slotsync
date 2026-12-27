package com.slotsync.service;

import com.slotsync.algorithm.ConflictDetectionAlgorithm.OperatingWindow;
import com.slotsync.algorithm.ResourceUtilizationAlgorithm;
import com.slotsync.algorithm.ResourceUtilizationAlgorithm.HourlyBucket;
import com.slotsync.algorithm.ResourceUtilizationAlgorithm.TimeSlice;
import com.slotsync.algorithm.ResourceUtilizationAlgorithm.UtilizationSummary;
import com.slotsync.dto.auth.UserDto;
import com.slotsync.dto.common.PageResponse;
import com.slotsync.dto.dashboard.DashboardDtos.*;
import com.slotsync.entity.*;
import com.slotsync.exception.BadRequestException;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.mapper.SlotSyncMapper;
import com.slotsync.notification.NotificationService;
import com.slotsync.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DashboardAnalyticsService {

    private static final List<BookingStatus> UTILIZED_STATUSES = List.of(
            BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN, BookingStatus.COMPLETED);
    private static final List<BookingStatus> UPCOMING_STATUSES = List.of(
            BookingStatus.PENDING_APPROVAL, BookingStatus.CONFIRMED);
    private static final List<BookingStatus> ACTIVE_STATUSES = List.of(
            BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN);
    private static final DateTimeFormatter SHORT_DATE = DateTimeFormatter.ofPattern("MMM dd");

    private final UserRepository userRepository;
    private final ResourceRepository resourceRepository;
    private final ResourceScheduleRepository scheduleRepository;
    private final BlockedSlotRepository blockedSlotRepository;
    private final BookingRepository bookingRepository;
    private final WaitingListRepository waitingListRepository;
    private final AuditLogRepository auditLogRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final ResourceService resourceService;
    private final ResourceUtilizationAlgorithm utilizationAlgorithm;
    private final Clock campusClock;
    private final SlotSyncMapper mapper;

    @Transactional(readOnly = true)
    public UserDashboardDto getUserDashboard(User user) {
        LocalDateTime now = LocalDateTime.now(campusClock);
        long total = bookingRepository.countByUserId(user.getId());
        long upcoming = bookingRepository.countByUserIdAndStatusInAndStartDateTimeAfter(
                user.getId(), UPCOMING_STATUSES, now);
        long active = bookingRepository.countByUserIdAndStatusInAndStartDateTimeLessThanEqualAndEndDateTimeGreaterThanEqual(
                user.getId(), ACTIVE_STATUSES, now, now);
        long completed = bookingRepository.countByUserIdAndStatusIn(
                user.getId(), List.of(BookingStatus.COMPLETED));
        long waitlist = waitingListRepository.countByUserIdAndStatusIn(
                user.getId(), List.of(WaitingListStatus.WAITING, WaitingListStatus.OFFERED));
        long unread = notificationService.countUnread(user.getId());

        var upcomingList = bookingRepository
                .findTop5ByUserIdAndStatusInAndStartDateTimeAfterOrderByStartDateTimeAsc(user.getId(), UPCOMING_STATUSES, now)
                .stream().map(mapper::toBookingDto).toList();
        var recentActivity = bookingRepository.findTop8ByUserIdOrderByUpdatedAtDesc(user.getId())
                .stream().map(mapper::toBookingDto).toList();
        var availableResources = resourceRepository.findByStatusOrderByNameAsc(ResourceStatus.ACTIVE)
                .stream().limit(4).map(mapper::toResourceDto).toList();

        // 7-day personal activity chart
        LocalDate today = LocalDate.now(campusClock);
        LocalDate from = today.minusDays(6);
        List<Booking> myRecentBookings = bookingRepository.findUserBookings(
                user.getId(), null, from, today, PageRequest.of(0, 500)).getContent();
        List<DailyTrendPoint> chart = buildDailyTrend(from, today, myRecentBookings);

        return new UserDashboardDto(
                user.getFullName(), total, upcoming, active, completed, waitlist, unread,
                upcomingList, availableResources, chart, recentActivity
        );
    }

    @Transactional(readOnly = true)
    public AdminDashboardDto getAdminDashboard() {
        long totalUsers = userRepository.count();
        long activeUsers = userRepository.countByActiveTrue();
        long totalResources = resourceRepository.count();
        long activeResources = resourceRepository.countByStatus(ResourceStatus.ACTIVE);
        long totalBookings = bookingRepository.count();
        long activeBookings = bookingRepository.countByStatusIn(ACTIVE_STATUSES);
        long pendingRequests = bookingRepository.countByStatus(BookingStatus.PENDING_APPROVAL);
        long activeWaitlist = waitingListRepository.countByStatus(WaitingListStatus.WAITING)
                + waitingListRepository.countByStatus(WaitingListStatus.OFFERED);

        long cancelledCount = bookingRepository.countByStatus(BookingStatus.CANCELLED);
        double cancellationRate = totalBookings == 0 ? 0.0 : round2((cancelledCount * 100.0) / totalBookings);

        LocalDate today = LocalDate.now(campusClock);
        LocalDate weekStart = today.minusDays(6);
        List<Booking> rangeBookings = bookingRepository.findInDateRange(weekStart, today);
        List<DailyTrendPoint> dailyBookings = buildDailyTrend(weekStart, today, rangeBookings);

        List<ResourceUtilizationPoint> resourceUtils = computeResourceUtilization(weekStart, today);
        double overallUtil = resourceUtils.isEmpty() ? 0.0
                : round2(resourceUtils.stream().mapToDouble(ResourceUtilizationPoint::utilizationPercentage).average().orElse(0.0));

        List<ResourceUtilizationPoint> popular = resourceUtils.stream()
                .sorted(Comparator.comparingLong(ResourceUtilizationPoint::bookingCount).reversed()
                        .thenComparingDouble(ResourceUtilizationPoint::utilizationPercentage).reversed())
                .limit(6)
                .toList();

        List<CategoryDistributionPoint> byCategory = buildCategoryDistribution(rangeBookings);
        List<PeakHourPoint> peakHours = utilizationAlgorithm.calculatePeakHours(
                rangeBookings.stream()
                        .filter(b -> b.getStatus() != BookingStatus.CANCELLED && b.getStatus() != BookingStatus.REJECTED)
                        .map(b -> new TimeSlice(b.getStartDateTime(), b.getEndDateTime(), b.getSeatsReserved()))
                        .toList()
        ).stream().map(this::toPeakHourPoint).toList();

        return new AdminDashboardDto(
                totalUsers, activeUsers, totalResources, activeResources,
                totalBookings, activeBookings, pendingRequests, activeWaitlist,
                overallUtil, cancellationRate, dailyBookings, popular, byCategory, peakHours
        );
    }

    @Transactional(readOnly = true)
    public AnalyticsDto getAnalytics(String period) {
        String normalized = period != null ? period.toLowerCase() : "monthly";
        LocalDate today = LocalDate.now(campusClock);
        LocalDate startDate = switch (normalized) {
            case "daily" -> today;
            case "weekly" -> today.minusDays(6);
            default -> today.minusDays(29);
        };

        List<Booking> bookings = bookingRepository.findInDateRange(startDate, today);
        long total = bookings.size();
        long cancelled = bookings.stream().filter(b -> b.getStatus() == BookingStatus.CANCELLED).count();
        long noShows = bookings.stream().filter(b -> b.getStatus() == BookingStatus.NO_SHOW).count();
        double cancellationRate = total == 0 ? 0.0 : round2((cancelled * 100.0) / total);

        List<ResourceUtilizationPoint> resourceUtils = computeResourceUtilization(startDate, today);
        double overallUtil = resourceUtils.isEmpty() ? 0.0
                : round2(resourceUtils.stream().mapToDouble(ResourceUtilizationPoint::utilizationPercentage).average().orElse(0.0));

        List<Booking> last30 = bookingRepository.findInDateRange(today.minusDays(29), today);
        List<DailyTrendPoint> dailyTrend = buildDailyTrend(today.minusDays(6), today, last30);
        List<DailyTrendPoint> weeklyTrend = buildWeeklyTrend(today.minusWeeks(7), today);
        List<DailyTrendPoint> monthlyTrend = buildDailyTrend(today.minusDays(29), today, last30);

        List<CategoryDistributionPoint> categories = buildCategoryDistribution(bookings);
        List<PeakHourPoint> peakHours = utilizationAlgorithm.calculatePeakHours(
                bookings.stream()
                        .filter(b -> b.getStatus() != BookingStatus.CANCELLED && b.getStatus() != BookingStatus.REJECTED)
                        .map(b -> new TimeSlice(b.getStartDateTime(), b.getEndDateTime(), b.getSeatsReserved()))
                        .toList()
        ).stream().map(this::toPeakHourPoint).toList();

        return new AnalyticsDto(
                normalized, overallUtil, cancellationRate, total, cancelled, noShows,
                dailyTrend, weeklyTrend, monthlyTrend, resourceUtils, categories, peakHours
        );
    }

    @Transactional(readOnly = true)
    public PageResponse<UserDto> listUsers(Role role, Boolean active, String search, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        String cleanSearch = (search != null && !search.isBlank()) ? search.trim() : null;
        Page<User> result = userRepository.searchUsers(
                role, active, cleanSearch,
                PageRequest.of(Math.max(0, page), safeSize, Sort.by(Sort.Direction.DESC, "createdAt"))
        );
        return PageResponse.from(result.map(mapper::toUserDto));
    }

    @Transactional
    public UserDto setUserActive(Long userId, boolean active, User actor, String ipAddress) {
        if (actor.getId().equals(userId) && !active) {
            throw new BadRequestException("You cannot deactivate your own account.");
        }
        User target = userRepository.findWithDepartmentById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        if (target.getRole() == Role.DEV && actor.getRole() != Role.DEV) {
            throw new com.slotsync.exception.SlotSyncException(
                    org.springframework.http.HttpStatus.FORBIDDEN,
                    "Only the DEV account can manage the DEV account.");
        }
        if (target.getRole() == Role.ADMIN && actor.getRole() != Role.DEV) {
            throw new com.slotsync.exception.SlotSyncException(
                    org.springframework.http.HttpStatus.FORBIDDEN,
                    "Only the DEV account can activate or deactivate administrator accounts.");
        }
        if (target.getRole() == Role.DEV && !active) {
            throw new BadRequestException("The singleton DEV account cannot be deactivated.");
        }
        target.setActive(active);
        target = userRepository.save(target);
        if (!active) {
            refreshTokenRepository.revokeAllForUser(target.getId(), java.time.Instant.now());
        }
        auditLogService.record(actor, active ? "USER_ACTIVATED" : "USER_DEACTIVATED",
                "USER", String.valueOf(userId), "Set active=" + active + " for " + target.getEmail(), ipAddress);
        return mapper.toUserDto(target);
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogDto> listAuditLogs(String action, String actorEmail, String entityType, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        Page<AuditLog> result = auditLogRepository.searchLogs(
                blankToNull(action), blankToNull(actorEmail), blankToNull(entityType),
                PageRequest.of(Math.max(0, page), safeSize)
        );
        return PageResponse.from(result.map(mapper::toAuditLogDto));
    }

    private List<ResourceUtilizationPoint> computeResourceUtilization(LocalDate startDate, LocalDate endDate) {
        List<Resource> resources = resourceRepository.findAllByOrderByNameAsc();
        List<Booking> allRange = bookingRepository.findInDateRange(startDate, endDate);
        List<BlockedSlot> allBlocks = blockedSlotRepository.findAllOverlapping(
                startDate.atStartOfDay(), endDate.plusDays(1).atStartOfDay());

        Map<Long, List<Booking>> bookingsByRes = allRange.stream()
                .collect(Collectors.groupingBy(b -> b.getResource().getId()));
        Map<Long, List<BlockedSlot>> blocksByRes = allBlocks.stream()
                .collect(Collectors.groupingBy(b -> b.getResource().getId()));

        List<ResourceUtilizationPoint> points = new ArrayList<>();
        for (Resource r : resources) {
            List<ResourceSchedule> schedules = scheduleRepository.findByResourceIdOrderByDayOfWeekAsc(r.getId());
            Map<DayOfWeek, OperatingWindow> windowMap = resourceService.toOperatingWindowMap(schedules);
            List<Booking> resBookings = bookingsByRes.getOrDefault(r.getId(), List.of());
            List<TimeSlice> counted = resBookings.stream()
                    .filter(b -> UTILIZED_STATUSES.contains(b.getStatus()))
                    .map(b -> new TimeSlice(b.getStartDateTime(), b.getEndDateTime(), b.getSeatsReserved()))
                    .toList();
            List<TimeSlice> blocked = blocksByRes.getOrDefault(r.getId(), List.of()).stream()
                    .map(b -> new TimeSlice(b.getStartDateTime(), b.getEndDateTime(), r.getCapacity()))
                    .toList();

            UtilizationSummary summary = utilizationAlgorithm.calculate(
                    startDate, endDate, r.getBookingMode(), r.getCapacity(), windowMap, counted, blocked);

            points.add(new ResourceUtilizationPoint(
                    r.getId(), r.getName(), r.getCode(),
                    r.getCategory() != null ? r.getCategory().getName() : "Other",
                    summary.bookedHours(), summary.availableOperatingHours(),
                    summary.utilizationPercentage(), resBookings.size()
            ));
        }
        return points;
    }

    private List<DailyTrendPoint> buildDailyTrend(LocalDate from, LocalDate to, List<Booking> bookings) {
        Map<LocalDate, List<Booking>> byDate = bookings.stream()
                .collect(Collectors.groupingBy(Booking::getBookingDate));
        List<DailyTrendPoint> out = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            List<Booking> dayList = byDate.getOrDefault(d, List.of());
            long total = dayList.size();
            long cancelled = dayList.stream().filter(b -> b.getStatus() == BookingStatus.CANCELLED).count();
            out.add(new DailyTrendPoint(d.format(SHORT_DATE), d.toString(), total, cancelled));
        }
        return out;
    }

    private List<DailyTrendPoint> buildWeeklyTrend(LocalDate from, LocalDate to) {
        List<Booking> bookings = bookingRepository.findInDateRange(from, to);
        List<DailyTrendPoint> out = new ArrayList<>();
        LocalDate cursor = from;
        int idx = 1;
        while (!cursor.isAfter(to)) {
            LocalDate wEnd = cursor.plusDays(6).isAfter(to) ? to : cursor.plusDays(6);
            LocalDate s = cursor;
            LocalDate e = wEnd;
            long count = bookings.stream()
                    .filter(b -> !b.getBookingDate().isBefore(s) && !b.getBookingDate().isAfter(e))
                    .count();
            long cancelled = bookings.stream()
                    .filter(b -> !b.getBookingDate().isBefore(s) && !b.getBookingDate().isAfter(e)
                            && b.getStatus() == BookingStatus.CANCELLED)
                    .count();
            out.add(new DailyTrendPoint("W" + idx + " (" + s.format(SHORT_DATE) + ")", s.toString(), count, cancelled));
            cursor = cursor.plusDays(7);
            idx++;
        }
        return out;
    }

    private List<CategoryDistributionPoint> buildCategoryDistribution(List<Booking> bookings) {
        String[] palette = {"#5145CD", "#2563EB", "#06B6D4", "#10B981", "#F59E0B", "#8B5CF6"};
        Map<String, Long> counts = new LinkedHashMap<>();
        for (Booking b : bookings) {
            String cat = b.getResource().getCategory() != null ? b.getResource().getCategory().getName() : "Other";
            counts.merge(cat, 1L, Long::sum);
        }
        List<CategoryDistributionPoint> out = new ArrayList<>();
        int i = 0;
        for (Map.Entry<String, Long> e : counts.entrySet()) {
            out.add(new CategoryDistributionPoint(e.getKey(), e.getValue(), palette[i % palette.length]));
            i++;
        }
        return out;
    }

    private PeakHourPoint toPeakHourPoint(HourlyBucket b) {
        return new PeakHourPoint(b.hour(), b.label(), b.bookingCount(), b.bookedMinutes());
    }

    private String blankToNull(String s) {
        return (s != null && !s.isBlank()) ? s.trim() : null;
    }

    private double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
