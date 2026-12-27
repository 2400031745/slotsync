package com.slotsync.service;

import com.slotsync.dto.campus.CampusDtos.*;
import com.slotsync.dto.resource.ResourceDtos.ResourceDto;
import com.slotsync.entity.*;
import com.slotsync.exception.BadRequestException;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.exception.SlotSyncException;
import com.slotsync.mapper.SlotSyncMapper;
import com.slotsync.notification.NotificationService;
import com.slotsync.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CampusHubService {

    private final ResourceRepository resourceRepository;
    private final BookingRepository bookingRepository;
    private final CampusClubRepository clubRepository;
    private final CampusEventRepository eventRepository;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final JdbcTemplate jdbcTemplate;
    private final Clock campusClock;
    private final SlotSyncMapper mapper;

    @Transactional(readOnly = true)
    public List<BuildingMapNodeDto> getCampusMapSummary() {
        List<Resource> resources = resourceRepository.findAllByOrderByNameAsc();
        LocalDateTime now = LocalDateTime.now(campusClock);

        Map<String, List<Resource>> byBuilding = resources.stream()
                .collect(Collectors.groupingBy(Resource::getBuilding, LinkedHashMap::new, Collectors.toList()));

        List<BuildingMapNodeDto> nodes = new ArrayList<>();
        for (Map.Entry<String, List<Resource>> entry : byBuilding.entrySet()) {
            String building = entry.getKey();
            List<Resource> list = entry.getValue();
            long activeCount = list.stream().filter(r -> r.getStatus() == ResourceStatus.ACTIVE).count();
            int totalCap = list.stream().mapToInt(Resource::getCapacity).sum();

            long busy = 0;
            for (Resource r : list) {
                var overlaps = bookingRepository.findOverlappingByStatuses(
                        r.getId(), List.of(BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN),
                        now, now.plusMinutes(1));
                if (!overlaps.isEmpty()) busy++;
            }

            long upcomingEvents = eventRepository.findByResourceBuildingIgnoreCaseAndStatus(building, "PUBLISHED").size();
            List<String> topNames = list.stream().limit(3).map(Resource::getName).toList();

            nodes.add(new BuildingMapNodeDto(
                    building, list.size(), activeCount, busy, upcomingEvents, totalCap, topNames));
        }
        return nodes;
    }

    @Transactional(readOnly = true)
    public List<CompanionResourceDto> getCompanions(Long resourceId) {
        String sql = """
            SELECT r.id, r.name, r.code, c.name AS category_name, r.building, r.capacity, r.image_url, rc.reason
            FROM resource_companions rc
            JOIN resources r ON r.id = rc.companion_resource_id
            LEFT JOIN resource_categories c ON c.id = r.category_id
            WHERE rc.resource_id = ?
            ORDER BY r.name ASC
        """;
        return jdbcTemplate.query(sql, (rs, i) -> new CompanionResourceDto(
                rs.getLong("id"),
                rs.getString("name"),
                rs.getString("code"),
                rs.getString("category_name"),
                rs.getString("building"),
                rs.getInt("capacity"),
                rs.getString("image_url"),
                rs.getString("reason")
        ), resourceId);
    }

    @Transactional(readOnly = true)
    public List<ClubDto> getClubs(Long userId) {
        Set<Long> joinedIds = userId == null ? Set.of() : new HashSet<>(
                jdbcTemplate.queryForList("SELECT club_id FROM club_memberships WHERE user_id = ?", Long.class, userId)
        );
        return clubRepository.findByActiveTrueOrderByMemberCountDesc().stream()
                .map(c -> new ClubDto(
                        c.getId(), c.getCode(), c.getName(), c.getCategory(), c.getBuilding(),
                        c.getDescription(), c.getLeadEmail(), c.getAccentColor(),
                        c.getMemberCount(), joinedIds.contains(c.getId())
                ))
                .toList();
    }

    @Transactional
    public ClubDto toggleJoinClub(Long clubId, User user) {
        CampusClub club = clubRepository.findById(clubId)
                .orElseThrow(() -> new ResourceNotFoundException("Club not found."));
        Integer exists = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM club_memberships WHERE user_id = ? AND club_id = ?",
                Integer.class, user.getId(), clubId);
        boolean joined;
        if (exists != null && exists > 0) {
            jdbcTemplate.update("DELETE FROM club_memberships WHERE user_id = ? AND club_id = ?", user.getId(), clubId);
            club.setMemberCount(Math.max(0, club.getMemberCount() - 1));
            joined = false;
        } else {
            jdbcTemplate.update("INSERT INTO club_memberships (user_id, club_id) VALUES (?, ?)", user.getId(), clubId);
            club.setMemberCount(club.getMemberCount() + 1);
            joined = true;
        }
        club = clubRepository.save(club);
        return new ClubDto(club.getId(), club.getCode(), club.getName(), club.getCategory(),
                club.getBuilding(), club.getDescription(), club.getLeadEmail(), club.getAccentColor(),
                club.getMemberCount(), joined);
    }

    @Transactional(readOnly = true)
    public List<EventDto> getEvents(Long userId) {
        Set<Long> rsvpIds = userId == null ? Set.of() : new HashSet<>(
                jdbcTemplate.queryForList("SELECT event_id FROM event_rsvps WHERE user_id = ?", Long.class, userId)
        );
        return eventRepository.findByStatusOrderByEventDateAscStartTimeAsc("PUBLISHED").stream()
                .map(e -> toEventDto(e, rsvpIds.contains(e.getId())))
                .toList();
    }

    @Transactional
    public EventDto createEventFromBooking(CreateEventRequest req, User user, String ipAddress) {
        Booking booking = bookingRepository.findWithDetailsById(req.bookingId())
                .orElseThrow(() -> new ResourceNotFoundException("Linked booking not found."));
        if (!booking.getUser().getId().equals(user.getId()) && !user.getRole().isStaffOrAbove()) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN, "You can only publish events for your own bookings.");
        }
        if (booking.getStatus() != BookingStatus.CONFIRMED && booking.getStatus() != BookingStatus.CHECKED_IN) {
            throw new BadRequestException("Only confirmed bookings can be published as campus events (pending approval bookings must be approved first).");
        }
        if (eventRepository.findByBookingId(booking.getId()).isPresent()) {
            throw new SlotSyncException(HttpStatus.CONFLICT, "This booking already has a published campus event.");
        }

        CampusClub club = null;
        if (req.clubId() != null) {
            club = clubRepository.findById(req.clubId())
                    .orElseThrow(() -> new BadRequestException("Selected club does not exist."));
        }

        int maxAttendees = req.maxAttendees() != null
                ? Math.min(req.maxAttendees(), booking.getResource().getCapacity())
                : booking.getResource().getCapacity();

        CampusEvent event = CampusEvent.builder()
                .title(req.title().trim())
                .description(req.description() != null ? req.description().trim() : "")
                .club(club)
                .booking(booking)
                .resource(booking.getResource())
                .organizer(user)
                .eventDate(booking.getBookingDate())
                .startTime(booking.getStartTime())
                .endTime(booking.getEndTime())
                .maxAttendees(Math.max(5, maxAttendees))
                .rsvpCount(0)
                .category(req.category() != null && !req.category().isBlank() ? req.category().trim().toUpperCase() : "WORKSHOP")
                .status("PUBLISHED")
                .build();
        event = eventRepository.save(event);

        auditLogService.record(user, "CAMPUS_EVENT_PUBLISHED", "EVENT", String.valueOf(event.getId()),
                event.getTitle() + " linked to " + booking.getBookingReference(), ipAddress);
        return toEventDto(event, false);
    }

    @Transactional
    public EventDto toggleEventRsvp(Long eventId, User user) {
        CampusEvent event = eventRepository.findByIdForUpdate(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Campus event not found."));
        if (!"PUBLISHED".equals(event.getStatus())) {
            throw new BadRequestException("This event is no longer accepting RSVPs.");
        }
        Integer exists = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM event_rsvps WHERE event_id = ? AND user_id = ?",
                Integer.class, eventId, user.getId());
        boolean rsvped;
        if (exists != null && exists > 0) {
            jdbcTemplate.update("DELETE FROM event_rsvps WHERE event_id = ? AND user_id = ?", eventId, user.getId());
            event.setRsvpCount(Math.max(0, event.getRsvpCount() - 1));
            rsvped = false;
        } else {
            if (event.getRsvpCount() >= event.getMaxAttendees()) {
                throw new SlotSyncException(HttpStatus.CONFLICT, "This campus event is at full RSVP capacity.");
            }
            jdbcTemplate.update("INSERT INTO event_rsvps (event_id, user_id) VALUES (?, ?)", eventId, user.getId());
            event.setRsvpCount(event.getRsvpCount() + 1);
            rsvped = true;
            notificationService.sendIdempotent(
                    user,
                    NotificationType.BOOKING_CONFIRMED,
                    "RSVP Confirmed: " + event.getTitle(),
                    "See you at " + event.getResource().getName() + " (" + event.getResource().getBuilding()
                            + ") on " + event.getEventDate() + " at " + event.getStartTime() + ".",
                    "EVENT",
                    event.getId(),
                    "RSVP:" + event.getId() + ":" + user.getId()
            );
        }
        event = eventRepository.save(event);
        return toEventDto(event, rsvped);
    }

    /**
     * Cross-module hook invoked when a booking is cancelled: automatically cancels
     * any linked campus event and alerts every RSVP'd student.
     */
    @Transactional
    public void handleBookingCancelled(Long bookingId) {
        eventRepository.findByBookingId(bookingId).ifPresent(event -> {
            if (!"CANCELLED".equals(event.getStatus())) {
                event.setStatus("CANCELLED");
                eventRepository.save(event);
                List<Long> rsvpUserIds = jdbcTemplate.queryForList(
                        "SELECT user_id FROM event_rsvps WHERE event_id = ?", Long.class, event.getId());
                for (Long uid : rsvpUserIds) {
                    User stub = new User();
                    stub.setId(uid);
                    notificationService.sendIdempotent(
                            stub,
                            NotificationType.BOOKING_CANCELLED,
                            "Event Cancelled: " + event.getTitle(),
                            "The host released the linked reservation for " + event.getResource().getName()
                                    + " on " + event.getEventDate() + ".",
                            "EVENT",
                            event.getId(),
                            "EVENT_CANCEL:" + event.getId() + ":" + uid
                    );
                }
            }
        });
    }

    @Transactional(readOnly = true)
    public List<ResourceDto> getFavorites(Long userId) {
        List<Long> ids = jdbcTemplate.queryForList(
                "SELECT resource_id FROM user_favorites WHERE user_id = ? ORDER BY created_at DESC", Long.class, userId);
        if (ids.isEmpty()) return List.of();
        return resourceRepository.findAllById(ids).stream().map(mapper::toResourceDto).toList();
    }

    @Transactional(readOnly = true)
    public Set<Long> getFavoriteIds(Long userId) {
        return new HashSet<>(jdbcTemplate.queryForList(
                "SELECT resource_id FROM user_favorites WHERE user_id = ?", Long.class, userId));
    }

    @Transactional
    public Map<String, Object> toggleFavorite(Long resourceId, Long userId) {
        if (!resourceRepository.existsById(resourceId)) {
            throw new ResourceNotFoundException("Resource not found.");
        }
        Integer exists = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM user_favorites WHERE user_id = ? AND resource_id = ?",
                Integer.class, userId, resourceId);
        boolean favorited;
        if (exists != null && exists > 0) {
            jdbcTemplate.update("DELETE FROM user_favorites WHERE user_id = ? AND resource_id = ?", userId, resourceId);
            favorited = false;
        } else {
            jdbcTemplate.update("INSERT INTO user_favorites (user_id, resource_id) VALUES (?, ?)", userId, resourceId);
            favorited = true;
        }
        return Map.of("resourceId", resourceId, "favorited", favorited);
    }

    @Transactional(readOnly = true)
    public ReliabilityScoreDto getReliabilityScore(Long userId) {
        long total = bookingRepository.countByUserId(userId);
        long completed = bookingRepository.countByUserIdAndStatusIn(userId, List.of(BookingStatus.COMPLETED));
        long checkedIn = bookingRepository.countByUserIdAndStatusIn(userId, List.of(BookingStatus.CHECKED_IN));
        long cancelled = bookingRepository.countByUserIdAndStatusIn(userId, List.of(BookingStatus.CANCELLED));
        long noShows = bookingRepository.countByUserIdAndStatusIn(userId, List.of(BookingStatus.NO_SHOW));

        int raw = 85 + (int) Math.min(15, (completed + checkedIn) * 3) - (int) (noShows * 12) - (int) Math.min(15, cancelled * 2);
        int score = Math.max(0, Math.min(100, raw));
        String tier = score >= 95 ? "PLATINUM" : score >= 82 ? "TRUSTED" : score >= 65 ? "STANDARD" : "WATCHLIST";
        String summary = total == 0
                ? "New member baseline — check in on time with your QR pass to earn Platinum reliability."
                : String.format("%d completed/checked-in, %d cancelled, %d no-shows.", completed + checkedIn, cancelled, noShows);
        return new ReliabilityScoreDto(score, tier, total, completed, checkedIn, cancelled, noShows, summary);
    }

    private EventDto toEventDto(CampusEvent e, boolean rsvped) {
        return new EventDto(
                e.getId(), e.getTitle(), e.getDescription(),
                e.getClub() != null ? e.getClub().getId() : null,
                e.getClub() != null ? e.getClub().getName() : null,
                e.getBooking() != null ? e.getBooking().getId() : null,
                e.getBooking() != null ? e.getBooking().getBookingReference() : null,
                e.getResource().getId(), e.getResource().getName(), e.getResource().getBuilding(),
                e.getOrganizer().getFullName(),
                e.getEventDate(), e.getStartTime(), e.getEndTime(),
                e.getMaxAttendees(), e.getRsvpCount(), e.getCategory(), e.getStatus(), rsvped
        );
    }
}
