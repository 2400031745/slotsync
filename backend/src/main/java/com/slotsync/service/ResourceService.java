package com.slotsync.service;

import com.slotsync.algorithm.ConflictDetectionAlgorithm;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.OccupiedInterval;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.OperatingWindow;
import com.slotsync.algorithm.ResourceUtilizationAlgorithm;
import com.slotsync.algorithm.ResourceUtilizationAlgorithm.TimeSlice;
import com.slotsync.dto.common.PageResponse;
import com.slotsync.dto.resource.ResourceDtos.*;
import com.slotsync.entity.*;
import com.slotsync.exception.BadRequestException;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.exception.SlotSyncException;
import com.slotsync.mapper.SlotSyncMapper;
import com.slotsync.notification.NotificationService;
import com.slotsync.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ResourceService {

    private static final List<BookingStatus> CAPACITY_STATUSES = List.of(
            BookingStatus.PENDING_APPROVAL, BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN);
    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("name", "capacity", "building", "createdAt");

    private final ResourceRepository resourceRepository;
    private final ResourceCategoryRepository categoryRepository;
    private final DepartmentRepository departmentRepository;
    private final ResourceScheduleRepository scheduleRepository;
    private final BlockedSlotRepository blockedSlotRepository;
    private final BookingRepository bookingRepository;
    private final WaitingListRepository waitingListRepository;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final ConflictDetectionAlgorithm conflictDetectionAlgorithm;
    private final ResourceUtilizationAlgorithm utilizationAlgorithm;
    private final Clock campusClock;
    private final SlotSyncMapper mapper;

    @Transactional(readOnly = true)
    public PageResponse<ResourceDto> searchResources(
            Long categoryId,
            String categorySlug,
            String building,
            Integer minCapacity,
            ResourceStatus status,
            String search,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String safeSort = ALLOWED_SORT_FIELDS.contains(sortBy) ? sortBy : "name";
        Sort.Direction direction = "desc".equalsIgnoreCase(sortDir) ? Sort.Direction.DESC : Sort.Direction.ASC;
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(Math.max(size, 1), 100), Sort.by(direction, safeSort));

        String cleanSearch = (search != null && !search.isBlank()) ? search.trim() : null;
        String cleanBuilding = (building != null && !building.isBlank()) ? building.trim() : null;
        String cleanSlug = (categorySlug != null && !categorySlug.isBlank()) ? categorySlug.trim() : null;

        Page<Resource> result = resourceRepository.searchResources(
                categoryId, cleanSlug, cleanBuilding, minCapacity, status, cleanSearch, pageable);
        return PageResponse.from(result.map(mapper::toResourceDto));
    }

    @Transactional(readOnly = true)
    public ResourceDetailDto getResourceDetail(Long id) {
        Resource resource = resourceRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));
        List<ResourceSchedule> schedules = scheduleRepository.findByResourceIdOrderByDayOfWeekAsc(id);
        LocalDateTime nowIst = LocalDateTime.now(campusClock);
        List<BlockedSlot> blocks = blockedSlotRepository.findOverlapping(
                id, nowIst, nowIst.plusDays(30));

        LocalDate today = LocalDate.now(campusClock);
        Map<DayOfWeek, OperatingWindow> scheduleMap = toOperatingWindowMap(schedules);
        List<Booking> todayBookings = bookingRepository.findOverlappingByStatuses(
                id, List.of(BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN, BookingStatus.COMPLETED),
                today.atStartOfDay(), today.plusDays(1).atStartOfDay());
        List<BlockedSlot> todayBlocks = blockedSlotRepository.findOverlapping(
                id, today.atStartOfDay(), today.plusDays(1).atStartOfDay());

        double todayUtil = utilizationAlgorithm.calculate(
                today, today, resource.getBookingMode(), resource.getCapacity(), scheduleMap,
                todayBookings.stream().map(b -> new TimeSlice(b.getStartDateTime(), b.getEndDateTime(), b.getSeatsReserved())).toList(),
                todayBlocks.stream().map(b -> new TimeSlice(b.getStartDateTime(), b.getEndDateTime(), resource.getCapacity())).toList()
        ).utilizationPercentage();

        return new ResourceDetailDto(
                mapper.toResourceDto(resource),
                schedules.stream().sorted(Comparator.comparing(ResourceSchedule::getDayOfWeek))
                        .map(mapper::toScheduleDto).toList(),
                blocks.stream().map(mapper::toBlockedSlotDto).toList(),
                todayUtil
        );
    }

    @Transactional(readOnly = true)
    public AvailabilityResponseDto getAvailability(Long resourceId, LocalDate date) {
        Resource resource = resourceRepository.findWithDetailsById(resourceId)
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));
        LocalDate targetDate = date != null ? date : LocalDate.now(campusClock);

        Optional<ResourceSchedule> scheduleOpt = scheduleRepository.findByResourceIdAndDayOfWeek(
                resourceId, targetDate.getDayOfWeek());
        if (scheduleOpt.isEmpty() || scheduleOpt.get().isClosed()) {
            return new AvailabilityResponseDto(resource.getId(), resource.getName(), targetDate,
                    resource.getBookingMode(), resource.getCapacity(), true,
                    null, null, List.of(), List.of(), Instant.now());
        }

        ResourceSchedule schedule = scheduleOpt.get();
        LocalDateTime dayStart = LocalDateTime.of(targetDate, schedule.getOpenTime());
        LocalDateTime dayEnd = LocalDateTime.of(targetDate, schedule.getCloseTime());
        LocalDateTime now = LocalDateTime.now(campusClock);

        List<Booking> bookings = bookingRepository.findOverlappingByStatuses(
                resourceId, CAPACITY_STATUSES, dayStart, dayEnd);
        List<WaitingListEntry> activeOffers = waitingListRepository.findActiveOffersOverlapping(
                resourceId, Instant.now(), dayStart, dayEnd);
        List<BlockedSlot> blockedSlots = blockedSlotRepository.findOverlapping(resourceId, dayStart, dayEnd);

        List<OccupiedInterval> occupied = new ArrayList<>();
        bookings.forEach(b -> occupied.add(new OccupiedInterval(
                b.getStartDateTime(), b.getEndDateTime(), b.getSeatsReserved(), "BOOKING", b.getBookingReference())));
        activeOffers.forEach(w -> occupied.add(new OccupiedInterval(
                w.getStartDateTime(), w.getEndDateTime(), w.getSeatsRequested(), "WAITLIST_OFFER", "WL-" + w.getId())));

        List<OccupiedInterval> blockedIntervals = blockedSlots.stream()
                .map(b -> new OccupiedInterval(b.getStartDateTime(), b.getEndDateTime(),
                        resource.getCapacity(), "BLOCKED", b.getReason()))
                .toList();

        int step = Math.max(15, resource.getSlotIncrementMinutes());
        List<AvailabilitySlotDto> slots = new ArrayList<>();
        LocalTime cursor = schedule.getOpenTime();
        while (!cursor.plusMinutes(step).isAfter(schedule.getCloseTime())) {
            LocalTime slotEnd = cursor.plusMinutes(step);
            LocalDateTime cs = LocalDateTime.of(targetDate, cursor);
            LocalDateTime ce = LocalDateTime.of(targetDate, slotEnd);

            boolean isPast = !cs.isAfter(now);
            boolean isBlocked = resource.getStatus() != ResourceStatus.ACTIVE || blockedIntervals.stream()
                    .anyMatch(b -> ConflictDetectionAlgorithm.intervalsOverlap(cs, ce, b.start(), b.end()));

            String slotStatus;
            int used = 0;
            int avail = resource.getCapacity();
            boolean available;

            if (isPast) {
                slotStatus = "PAST";
                available = false;
                avail = 0;
            } else if (isBlocked) {
                slotStatus = "BLOCKED";
                available = false;
                used = resource.getCapacity();
                avail = 0;
            } else if (resource.getBookingMode() == BookingMode.EXCLUSIVE) {
                boolean hasOverlap = occupied.stream()
                        .anyMatch(o -> ConflictDetectionAlgorithm.intervalsOverlap(cs, ce, o.start(), o.end()));
                used = hasOverlap ? resource.getCapacity() : 0;
                avail = hasOverlap ? 0 : resource.getCapacity();
                available = !hasOverlap;
                slotStatus = hasOverlap ? "FULL" : "AVAILABLE";
            } else {
                used = conflictDetectionAlgorithm.computePeakConcurrentSeats(cs, ce, occupied);
                avail = Math.max(0, resource.getCapacity() - used);
                available = avail > 0;
                slotStatus = avail == 0 ? "FULL" : (used > 0 ? "PARTIAL" : "AVAILABLE");
            }

            slots.add(new AvailabilitySlotDto(
                    cursor, slotEnd, cs, ce, available, used, avail, slotStatus,
                    cursor + " - " + slotEnd
            ));

            LocalTime next = cursor.plusMinutes(step);
            if (!next.isAfter(cursor)) break;
            cursor = next;
        }

        return new AvailabilityResponseDto(
                resource.getId(), resource.getName(), targetDate, resource.getBookingMode(),
                resource.getCapacity(), false, schedule.getOpenTime(), schedule.getCloseTime(),
                slots, blockedSlots.stream().map(mapper::toBlockedSlotDto).toList(), Instant.now()
        );
    }

    @Transactional
    public ResourceDto createResource(UpsertResourceRequest req, User admin, String ipAddress) {
        if (resourceRepository.existsByCodeIgnoreCase(req.code().trim())) {
            throw new SlotSyncException(HttpStatus.CONFLICT, "A resource with code '" + req.code() + "' already exists.");
        }
        validateResourceRules(req);

        ResourceCategory category = categoryRepository.findById(req.categoryId())
                .orElseThrow(() -> new BadRequestException("Category not found."));
        Department department = req.departmentId() != null
                ? departmentRepository.findById(req.departmentId()).orElseThrow(() -> new BadRequestException("Department not found."))
                : null;

        Resource resource = Resource.builder()
                .name(req.name().trim())
                .code(req.code().trim().toUpperCase())
                .category(category)
                .department(department)
                .building(req.building().trim())
                .floor(req.floor())
                .roomNumber(req.roomNumber())
                .capacity(req.capacity())
                .bookingMode(req.bookingMode() != null ? req.bookingMode() : BookingMode.EXCLUSIVE)
                .description(req.description())
                .facilities(mapper.writeJsonList(req.facilities()))
                .bookingRules(req.bookingRules())
                .imageUrl(req.imageUrl() != null && !req.imageUrl().isBlank() ? req.imageUrl() : defaultImageForSlug(category.getSlug()))
                .galleryUrls(mapper.writeJsonList(req.galleryUrls() != null ? req.galleryUrls() : List.of()))
                .minBookingMinutes(req.minBookingMinutes())
                .maxBookingMinutes(req.maxBookingMinutes())
                .slotIncrementMinutes(req.slotIncrementMinutes())
                .requiresApproval(req.requiresApproval())
                .maxAdvanceDays(req.maxAdvanceDays())
                .status(req.status() != null ? req.status() : ResourceStatus.ACTIVE)
                .build();
        resource = resourceRepository.save(resource);

        applySchedules(resource, req.schedules());
        auditLogService.record(admin, "RESOURCE_CREATED", "RESOURCE", String.valueOf(resource.getId()),
                "Created resource " + resource.getCode() + " (" + resource.getName() + ")", ipAddress);
        return mapper.toResourceDto(resource);
    }

    @Transactional
    public ResourceDto updateResource(Long id, UpsertResourceRequest req, User admin, String ipAddress) {
        // Serialize resource rule/capacity edits with bookings and waitlist offers on the same row lock
        Resource resource = resourceRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));
        validateResourceRules(req);

        LocalDateTime nowIst = LocalDateTime.now(campusClock);
        List<Booking> futureBookings = bookingRepository.findFutureByResourceAndStatuses(
                id, CAPACITY_STATUSES, nowIst);
        List<WaitingListEntry> futureOffers = waitingListRepository.findFutureActiveOffers(
                id, Instant.now(), nowIst);

        BookingMode requestedMode = req.bookingMode() != null ? req.bookingMode() : resource.getBookingMode();
        if (requestedMode != resource.getBookingMode() && (!futureBookings.isEmpty() || !futureOffers.isEmpty())) {
            throw new SlotSyncException(HttpStatus.CONFLICT,
                    "Cannot change booking mode while " + futureBookings.size()
                            + " active booking(s) and " + futureOffers.size() + " active offer(s) exist.");
        }

        if (req.capacity() < resource.getCapacity() && (!futureBookings.isEmpty() || !futureOffers.isEmpty())) {
            List<OccupiedInterval> futureOccupied = new ArrayList<>();
            futureBookings.forEach(b -> futureOccupied.add(new OccupiedInterval(
                    b.getStartDateTime(), b.getEndDateTime(), b.getSeatsReserved(), "BOOKING", b.getBookingReference())));
            futureOffers.forEach(w -> futureOccupied.add(new OccupiedInterval(
                    w.getStartDateTime(), w.getEndDateTime(), w.getSeatsRequested(), "WAITLIST_OFFER", "WL-" + w.getId())));

            long minRequiredSeats = resource.getBookingMode() == BookingMode.EXCLUSIVE
                    ? 1L
                    : conflictDetectionAlgorithm.computePeakConcurrentSeatsLong(nowIst, nowIst.plusDays(400), futureOccupied);
            if (req.capacity() < minRequiredSeats) {
                throw new SlotSyncException(HttpStatus.CONFLICT,
                        "Cannot reduce capacity to " + req.capacity()
                                + " because future reservations/offers require up to " + minRequiredSeats + " seat(s).");
            }
        }

        String normalizedCode = req.code().trim().toUpperCase();
        if (!resource.getCode().equalsIgnoreCase(normalizedCode)
                && resourceRepository.existsByCodeIgnoreCase(normalizedCode)) {
            throw new SlotSyncException(HttpStatus.CONFLICT, "Another resource already uses code '" + normalizedCode + "'.");
        }

        ResourceCategory category = categoryRepository.findById(req.categoryId())
                .orElseThrow(() -> new BadRequestException("Category not found."));
        Department department = req.departmentId() != null
                ? departmentRepository.findById(req.departmentId()).orElseThrow(() -> new BadRequestException("Department not found."))
                : null;

        resource.setName(req.name().trim());
        resource.setCode(normalizedCode);
        resource.setCategory(category);
        resource.setDepartment(department);
        resource.setBuilding(req.building().trim());
        resource.setFloor(req.floor());
        resource.setRoomNumber(req.roomNumber());
        resource.setCapacity(req.capacity());
        resource.setBookingMode(requestedMode);
        resource.setDescription(req.description());
        resource.setFacilities(mapper.writeJsonList(req.facilities()));
        resource.setBookingRules(req.bookingRules());
        if (req.imageUrl() != null && !req.imageUrl().isBlank()) {
            resource.setImageUrl(req.imageUrl());
        }
        if (req.galleryUrls() != null) {
            resource.setGalleryUrls(mapper.writeJsonList(req.galleryUrls()));
        }
        resource.setMinBookingMinutes(req.minBookingMinutes());
        resource.setMaxBookingMinutes(req.maxBookingMinutes());
        resource.setSlotIncrementMinutes(req.slotIncrementMinutes());
        resource.setRequiresApproval(req.requiresApproval());
        resource.setMaxAdvanceDays(req.maxAdvanceDays());
        if (req.status() != null) {
            resource.setStatus(req.status());
        }

        resource = resourceRepository.save(resource);
        if (req.schedules() != null && !req.schedules().isEmpty()) {
            applySchedules(resource, req.schedules());
        }

        auditLogService.record(admin, "RESOURCE_UPDATED", "RESOURCE", String.valueOf(resource.getId()),
                "Updated resource " + resource.getCode(), ipAddress);
        return mapper.toResourceDto(resource);
    }

    @Transactional
    public void deactivateResource(Long id, User admin, String ipAddress) {
        Resource resource = resourceRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));
        resource.setStatus(ResourceStatus.INACTIVE);
        resourceRepository.save(resource);
        auditLogService.record(admin, "RESOURCE_DEACTIVATED", "RESOURCE", String.valueOf(id),
                "Deactivated resource " + resource.getCode(), ipAddress);
    }

    @Transactional(readOnly = true)
    public BlockedSlotPreviewDto previewBlockedSlot(Long resourceId, LocalDateTime start, LocalDateTime end) {
        if (start == null || end == null || !start.isBefore(end)) {
            throw new BadRequestException("Blocked slot end time must be after start time.");
        }
        resourceRepository.findById(resourceId)
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));
        List<Booking> affectedBookings = bookingRepository.findOverlappingByStatuses(
                resourceId, CAPACITY_STATUSES, start, end);
        List<WaitingListEntry> affectedOffers = waitingListRepository.findActiveOffersOverlapping(
                resourceId, Instant.now(), start, end);
        List<String> refs = affectedBookings.stream()
                .map(Booking::getBookingReference)
                .limit(20)
                .toList();
        return new BlockedSlotPreviewDto(affectedBookings.size(), affectedOffers.size(), refs);
    }

    @Transactional
    public BlockedSlotDto addBlockedSlot(Long resourceId, CreateBlockedSlotRequest req, User admin, String ipAddress) {
        if (!req.startDateTime().isBefore(req.endDateTime())) {
            throw new BadRequestException("Blocked slot end time must be after start time.");
        }
        Resource resource = resourceRepository.findByIdForUpdate(resourceId)
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));

        BlockedSlot block = BlockedSlot.builder()
                .resource(resource)
                .startDateTime(req.startDateTime())
                .endDateTime(req.endDateTime())
                .reason(req.reason().trim())
                .blockType(req.blockType() != null ? req.blockType() : BlockType.MAINTENANCE)
                .createdBy(admin)
                .build();
        block = blockedSlotRepository.save(block);

        // Notify users with overlapping active bookings
        List<Booking> affected = bookingRepository.findOverlappingByStatuses(
                resourceId, CAPACITY_STATUSES, req.startDateTime(), req.endDateTime());
        for (Booking b : affected) {
            notificationService.sendIdempotent(
                    b.getUser(),
                    NotificationType.MAINTENANCE_ALERT,
                    "Maintenance Alert: " + resource.getName(),
                    "A " + block.getBlockType().name().toLowerCase() + " window overlaps your booking "
                            + b.getBookingReference() + " (" + block.getReason() + "). Please check your booking status.",
                    "BOOKING",
                    b.getId(),
                    "MAINT:" + block.getId() + ":" + b.getId()
            );
        }

        auditLogService.record(admin, "BLOCKED_SLOT_CREATED", "RESOURCE", String.valueOf(resourceId),
                block.getBlockType() + " block " + req.startDateTime() + " to " + req.endDateTime() + ": " + req.reason(),
                ipAddress);
        return mapper.toBlockedSlotDto(block);
    }

    @Transactional
    public void deleteBlockedSlot(Long resourceId, Long blockId, User admin, String ipAddress) {
        resourceRepository.findByIdForUpdate(resourceId)
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));
        BlockedSlot block = blockedSlotRepository.findById(blockId)
                .filter(b -> b.getResource().getId().equals(resourceId))
                .orElseThrow(() -> new ResourceNotFoundException("Blocked slot not found."));
        blockedSlotRepository.delete(block);
        auditLogService.record(admin, "BLOCKED_SLOT_DELETED", "RESOURCE", String.valueOf(resourceId),
                "Removed blocked slot #" + blockId, ipAddress);
    }

    @Transactional(readOnly = true)
    public List<CategoryDto> getCategories() {
        return categoryRepository.findAll(Sort.by("name")).stream().map(mapper::toCategoryDto).toList();
    }

    @Transactional(readOnly = true)
    public List<DepartmentDto> getDepartments() {
        return departmentRepository.findAll(Sort.by("name")).stream().map(mapper::toDepartmentDto).toList();
    }

    @Transactional(readOnly = true)
    public List<String> getBuildings() {
        return resourceRepository.findDistinctBuildings();
    }

    public Map<DayOfWeek, OperatingWindow> toOperatingWindowMap(List<ResourceSchedule> schedules) {
        Map<DayOfWeek, OperatingWindow> map = new EnumMap<>(DayOfWeek.class);
        for (ResourceSchedule s : schedules) {
            map.put(s.getDayOfWeek(), new OperatingWindow(s.isClosed(), s.getOpenTime(), s.getCloseTime()));
        }
        return map;
    }

    private void applySchedules(Resource resource, List<ScheduleRequest> requests) {
        scheduleRepository.deleteByResourceId(resource.getId());
        scheduleRepository.flush();
        List<ResourceSchedule> toSave = new ArrayList<>();
        if (requests == null || requests.isEmpty()) {
            for (DayOfWeek day : DayOfWeek.values()) {
                toSave.add(ResourceSchedule.builder()
                        .resource(resource)
                        .dayOfWeek(day)
                        .openTime(day == DayOfWeek.SUNDAY ? LocalTime.of(9, 0) : LocalTime.of(8, 0))
                        .closeTime(day == DayOfWeek.SUNDAY ? LocalTime.of(18, 0) : LocalTime.of(22, 0))
                        .closed(false)
                        .build());
            }
        } else {
                for (ScheduleRequest sr : requests) {
                if (sr.openTime() == null || sr.closeTime() == null) {
                    throw new BadRequestException("Open and close times are required for " + sr.dayOfWeek());
                }
                if (!sr.closed() && !sr.openTime().isBefore(sr.closeTime())) {
                    throw new BadRequestException("Close time must be after open time for " + sr.dayOfWeek());
                }
                toSave.add(ResourceSchedule.builder()
                        .resource(resource)
                        .dayOfWeek(sr.dayOfWeek())
                        .openTime(sr.openTime())
                        .closeTime(sr.closeTime())
                        .closed(sr.closed())
                        .build());
            }
        }
        scheduleRepository.saveAll(toSave);
    }

    private void validateResourceRules(UpsertResourceRequest req) {
        if (req.capacity() < 1) {
            throw new BadRequestException("Resource capacity must be at least 1.");
        }
        if (req.minBookingMinutes() < 1) {
            throw new BadRequestException("Minimum booking duration must be positive.");
        }
        if (req.minBookingMinutes() > req.maxBookingMinutes()) {
            throw new BadRequestException("Minimum booking duration cannot exceed maximum booking duration.");
        }
        if (req.slotIncrementMinutes() < 1) {
            throw new BadRequestException("Slot increment minutes must be positive.");
        }
        if (req.maxAdvanceDays() < 0) {
            throw new BadRequestException("Maximum advance booking days cannot be negative.");
        }
    }

    private String defaultImageForSlug(String slug) {
        if (slug == null) return "/images/meeting-space.jpg";
        return switch (slug) {
            case "computer-labs" -> "/images/computer-lab.jpg";
            case "seminar-halls" -> "/images/seminar-hall.jpg";
            case "presentation-equipment", "electronic-equipment" -> "/images/equipment-lab.jpg";
            default -> "/images/meeting-space.jpg";
        };
    }
}
