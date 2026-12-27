# SlotSync Core Algorithms & Complexity Analysis

All scheduling, queue ranking, slot recommendation, and analytics algorithms live in `com.slotsync.algorithm` as stateless, side-effect-free Java classes with dedicated unit tests.

---

## Algorithm A: Booking Conflict Detection (`ConflictDetectionAlgorithm`)

### Overlap Predicate
Two half-open time intervals \([s_1, e_1)\) and \([s_2, e_2)\) overlap if and only if:

$$s_1 < e_2 \land e_1 > s_2$$

Adjacent bookings (e.g., `10:00–11:00` and `11:00–12:00`) do **not** conflict.

### Rules Checked
1. Defensive null/bounds checks on `rules`, `capacity`, duration settings, `now`, `operatingWindow`, and interval lists.
2. Date and time validity (`start < end`, exact whole-minute precision with zero seconds/nanos, same-calendar-day IST invariant, strict `start > now` relative to injected `Asia/Kolkata` `campusClock`).
3. Resource operating hours for the requested `DayOfWeek`.
4. Duration bounds (`minBookingMinutes <= duration <= maxBookingMinutes`), **both start-time grid alignment (relative to `openTime`) and duration increment alignment**, and `maxAdvanceDays`.
5. Maintenance/event blackout overlaps (`blocked_slots`).
6. Active reservation overlap filtering (considers `PENDING_APPROVAL`, `CONFIRMED`, `CHECKED_IN`; ignores `CANCELLED`, `REJECTED`, `NO_SHOW`, `COMPLETED`).
7. Active unexpired `waiting_list` offers (`status = OFFERED` and `offerExpiresAt > now`) reserve capacity so new public bookings cannot steal an offered slot!
8. Booking mode enforcement:
   - `EXCLUSIVE`: any overlap causes a conflict.
   - `SHARED_CAPACITY`: overflow-safe `long` peak simultaneous reserved seats across the requested interval (computed via a **sweep-line event algorithm** ordering departures before arrivals) plus `requestedSeats` must not exceed `resource.capacity`.

### Complexity
- Exclusive conflict scan: **O(B + M)** time, **O(1)** extra space (B = active bookings in window, M = blocked slots).
- Shared-capacity sweep-line check: **O(B log B + M)** time, **O(B)** space. Exact even when multiple partial bookings stagger across the requested interval!

---

## Algorithm B: Priority-Based Waiting List (`WaitingListPriorityAlgorithm`)

Each eligible waiting-list entry receives a normalized score in `[0, 100]` using four weighted components:

| Component | Weight | Formula (normalized 0–100) |
| --- | --- | --- |
| Waiting Duration | 40% | \(\min(100, (\text{waitMinutes} / 4320) \times 100)\) (saturates at 72 h) |
| Request Urgency | 30% | `LOW=25`, `NORMAL=50`, `HIGH=80`, `CRITICAL=100` |
| Previous Unsuccessful Attempts | 20% | \(\min(100, \text{failedAttempts} \times 25)\) |
| Fairness Adjustment | 10% | \(\max(0, 100 - \text{recentBookings30Days} \times 15)\) |

$$\text{Total Score} = 0.40 \cdot W + 0.30 \cdot U + 0.20 \cdot A + 0.10 \cdot F$$

### Anti-Manipulation & Fairness Controls
- **Urgency Cap**: Students cannot self-assign `CRITICAL` urgency; server-side validation caps `STUDENT` requests at `HIGH` (80) unless elevated by an administrator. Only `FACULTY`/`ADMIN` academic sessions can request `CRITICAL`.
- **Fairness Adjustment**: Server-computed strictly from the user's confirmed/completed bookings over the trailing 30 days—never trusted from client input. Users who monopolize a resource automatically yield tie-margin to infrequent users.
- **Previous Failed Attempts**: Server-incremented only when an eligible request is bypassed or a higher-priority user receives a slot.
- **Deterministic Tie-Breaking**:
  1. Higher `totalPriorityScore` (4-decimal precision).
  2. Earlier `createdAt` waiting timestamp.
  3. Earlier `id` (monotonically increasing primary key).

### Complexity
- Scoring `N` entries: **O(N)**.
- Sorting `N` entries: **O(N log N)** time, **O(N)** space.

---

## Algorithm C: Alternative Slot Recommendation (`AlternativeSlotRecommendationAlgorithm`)

When a requested slot `[start, end]` conflicts:
1. Compute requested duration `d = end - start` and slot step `step = resource.slotIncrementMinutes`.
2. Scan candidate start times within operating hours for day offsets `0, 1, 2, ... up to 7` days (respecting `maxAdvanceDays`).
3. Discard past slots, blocked intervals, and intervals failing Algorithm A for `requestedSeats`.
4. Rank valid candidates by proximity score:
   - `proximityMinutes = |candidateStart - requestedStart| + dayOffset * 1440`
   - Tie-break: earlier `candidateStart`.
5. Return the **top 3** distinct recommendations with human-readable proximity reasons (e.g., `"30 min later"`, `"1 hr earlier"`, `"Tomorrow at 10:00"`).

### Complexity
- **O(D × S × B log B)** in the worst case (bounded tightly in practice since `D <= 7`, `S <= 48`, and `B` is small per resource-day).

---

## Algorithm D: Resource Utilization (`ResourceUtilizationAlgorithm`)

$$\text{Utilization (\%)} = \begin{cases} 0 & \text{if Available Operating Hours} \le 0 \\ \min\left(100, \dfrac{\text{Booked Hours}}{\text{Available Operating Hours}} \times 100\right) & \text{otherwise} \end{cases}$$

- Operating hours are computed from `resource_schedules` across the target window (Daily, Weekly, or Monthly), minus overlapping `blocked_slots` (maintenance/holidays).
- Booking intervals are clamped to `[windowStart, windowEnd]` so cross-midnight or multi-day ranges are never overcounted.
- For `SHARED_CAPACITY` resources, seat-hours are divided by `operatingHours * capacity`.
- For `EXCLUSIVE` resources, overlapping intervals (if any) are merged before summing duration.
- Division by zero is explicitly guarded.
- Peak booking hour histogram aggregates overlapping minutes per hour bucket `0..23`.

### Complexity
- Interval clamping & merging: **O(B log B)** time, **O(B)** space.
