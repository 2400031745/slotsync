-- ============================================================================
-- SlotSync Schema Upgrade (V4)
-- 1. Email OTP Verification (pending_registrations + password_reset_otps + users.email_verified)
-- 2. KL University (KLEF) Green Fields, Vaddeswaram, Vijayawada real blocks,
--    departments, seminar halls, research labs, library pods, SAC & sports arenas.
-- 3. Internally connected smart campus modules:
--    - resource_companions (paired room + AV equipment kits)
--    - user_favorites (saved/bookmarked spaces)
--    - campus_clubs & club_memberships (KL SAC student clubs)
--    - campus_events & event_rsvps (events linked directly to bookings)
--    - bookings.club_id & bookings.event_title
-- ============================================================================

-- 1. Email Verification & OTP Tables
ALTER TABLE users ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE pending_registrations (
    id BIGINT NOT NULL AUTO_INCREMENT,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL,
    university_id VARCHAR(60) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    department_id BIGINT NULL,
    otp_hash VARCHAR(128) NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    max_attempts INT NOT NULL DEFAULT 5,
    expires_at TIMESTAMP NOT NULL,
    resend_available_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_pending_reg_email UNIQUE (email),
    CONSTRAINT fk_pending_reg_dept FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE SET NULL,
    CONSTRAINT chk_pending_reg_role CHECK (role IN ('STUDENT', 'FACULTY'))
);

CREATE TABLE password_reset_otps (
    id BIGINT NOT NULL AUTO_INCREMENT,
    email VARCHAR(160) NOT NULL,
    otp_hash VARCHAR(128) NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    max_attempts INT NOT NULL DEFAULT 5,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
);
CREATE INDEX idx_pwd_reset_email ON password_reset_otps (email, used);

-- 2. Connected Smart Campus Tables
CREATE TABLE resource_companions (
    resource_id BIGINT NOT NULL,
    companion_resource_id BIGINT NOT NULL,
    reason VARCHAR(200),
    PRIMARY KEY (resource_id, companion_resource_id),
    CONSTRAINT fk_rc_resource FOREIGN KEY (resource_id) REFERENCES resources (id) ON DELETE CASCADE,
    CONSTRAINT fk_rc_companion FOREIGN KEY (companion_resource_id) REFERENCES resources (id) ON DELETE CASCADE
);

CREATE TABLE user_favorites (
    user_id BIGINT NOT NULL,
    resource_id BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, resource_id),
    CONSTRAINT fk_uf_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_uf_resource FOREIGN KEY (resource_id) REFERENCES resources (id) ON DELETE CASCADE
);

CREATE TABLE campus_clubs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(50) NOT NULL,
    building VARCHAR(120) NOT NULL,
    description VARCHAR(600),
    lead_email VARCHAR(160),
    accent_color VARCHAR(20) DEFAULT '#0047AB',
    member_count INT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_campus_clubs_code UNIQUE (code)
);

CREATE TABLE club_memberships (
    user_id BIGINT NOT NULL,
    club_id BIGINT NOT NULL,
    role_in_club VARCHAR(30) NOT NULL DEFAULT 'MEMBER',
    joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, club_id),
    CONSTRAINT fk_cm_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_cm_club FOREIGN KEY (club_id) REFERENCES campus_clubs (id) ON DELETE CASCADE
);

CREATE TABLE campus_events (
    id BIGINT NOT NULL AUTO_INCREMENT,
    title VARCHAR(160) NOT NULL,
    description VARCHAR(1000),
    club_id BIGINT NULL,
    booking_id BIGINT NULL,
    resource_id BIGINT NOT NULL,
    organizer_id BIGINT NOT NULL,
    event_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    max_attendees INT NOT NULL DEFAULT 50,
    rsvp_count INT NOT NULL DEFAULT 0,
    category VARCHAR(50) NOT NULL DEFAULT 'WORKSHOP',
    status VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_ev_club FOREIGN KEY (club_id) REFERENCES campus_clubs (id) ON DELETE SET NULL,
    CONSTRAINT fk_ev_booking FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE SET NULL,
    CONSTRAINT fk_ev_resource FOREIGN KEY (resource_id) REFERENCES resources (id) ON DELETE CASCADE,
    CONSTRAINT fk_ev_organizer FOREIGN KEY (organizer_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_campus_events_date_status ON campus_events (event_date, status);

CREATE TABLE event_rsvps (
    event_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    rsvped_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (event_id, user_id),
    CONSTRAINT fk_rsvp_event FOREIGN KEY (event_id) REFERENCES campus_events (id) ON DELETE CASCADE,
    CONSTRAINT fk_rsvp_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

ALTER TABLE bookings ADD COLUMN club_id BIGINT NULL;
ALTER TABLE bookings ADD CONSTRAINT fk_bookings_club FOREIGN KEY (club_id) REFERENCES campus_clubs (id) ON DELETE SET NULL;

-- 3. Update KL University (KLEF) Green Fields, Vaddeswaram branding in site_settings
UPDATE site_settings SET setting_value = 'SlotSync · KL University' WHERE setting_key = 'site_name';
UPDATE site_settings SET setting_value = 'Green Fields, Vaddeswaram · Vijayawada Campus Resource Platform' WHERE setting_key = 'site_tagline';
UPDATE site_settings SET setting_value = 'KL Green Fields.' WHERE setting_key = 'hero_title_line1';
UPDATE site_settings SET setting_value = 'One Smart Campus Grid.' WHERE setting_key = 'hero_title_highlight';
UPDATE site_settings SET setting_value = 'Book C-Block CODE labs, R&D Block research centers, Peacock, Rose & Jasmine Halls, Central Library pods, Open Air Theatre, SAC arenas, and AV kits across KL Deemed to be University, Vaddeswaram.' WHERE setting_key = 'hero_description';
UPDATE site_settings SET setting_value = '2400031745cse1@gmail.com' WHERE setting_key = 'support_email';

-- 4. Update & enrich KL University Departments
UPDATE departments SET code = 'CSE', name = 'Computer Science & Engineering (KLEF)', building = 'C-Block', description = 'Software engineering, CODE AI Excellence, cloud systems, and cybersecurity labs.' WHERE code = 'CSE';
UPDATE departments SET code = 'ECE', name = 'Electronics & Communication Engineering', building = 'R&D Block', description = 'VLSI & MEMS, 5G use-case testing, antennas, and embedded IoT research centers.' WHERE code = 'ECE';
UPDATE departments SET code = 'MECH', name = 'Mechanical Engineering & Fab Lab', building = 'M-Block', description = 'Robotics prototyping, CAD/CAM suites, additive manufacturing, and makerspace.' WHERE code = 'MECH';
UPDATE departments SET code = 'KLBS', name = 'KL Business School (KLBS)', building = 'KLBS Block', description = 'Management amphitheaters, analytics case rooms, and executive seminar suites.' WHERE code = 'BUS';
UPDATE departments SET code = 'SAC', name = 'Student Activity Center (KL SAC)', building = 'SAC Complex', description = '24+ student-run technical, coding, cultural, esports, and innovation clubs.' WHERE code = 'DES';
UPDATE departments SET code = 'KLU', name = 'Central Campus & Infrastructure', building = 'Central Block', description = 'Green Fields shared auditoriums, Central Library, OAT, and Indoor Stadium.' WHERE code = 'GEN';

INSERT INTO departments (code, name, building, description) VALUES
('AIDS', 'Artificial Intelligence & Data Science', 'C-Block', 'Deep learning GPU clusters, generative AI research, and data engineering studios.'),
('ACIC', 'ACIC-KL Startups & Incubation', 'R&D Block', 'Atal Community Innovation Centre & KLTIF startup mentoring bays.');

-- 5. Add KL University Sports & Incubation categories
INSERT INTO resource_categories (name, slug, description, icon, color_hex, requires_approval_default) VALUES
('Sports & Activity Venues', 'sports-sac', 'Open Air Theatre, Indoor Stadium courts, and SAC club arenas.', 'Activity', '#24F08E', FALSE),
('Library & Incubation Pods', 'library-incubation', 'Central Library RFID/KOHA discussion pods and ACIC startup lounges.', 'BookOpen', '#0047AB', FALSE);

-- 6. Remap existing 12 resources to real KL University Green Fields venues
UPDATE resources SET name = 'CODE · AI & Deep Learning Lab', code = 'LAB-CODE-C401', building = 'C-Block', floor = '4th Floor', room_number = 'C-401',
  description = 'Center of Digital & AI Excellence (CODE) GPU workstation cluster with dual 4K displays, RTX servers, and campus fiber inside KL University C-Block.' WHERE code = 'LAB-AI-301';

UPDATE resources SET name = 'Microsoft & IBM Cloud Systems Lab', code = 'LAB-CLD-C204', building = 'C-Block', floor = '2nd Floor', room_number = 'C-204',
  description = 'Industry-collaborative cloud and systems lab in C-Block with dual-boot hosts, isolated VLAN sandbox racks, and 75-inch smart touch panel.' WHERE code = 'LAB-SYS-204';

UPDATE resources SET name = '5G & Cybersecurity Sandbox Lab', code = 'LAB-5G-R205', building = 'R&D Block', floor = '2nd Floor', room_number = 'R-205',
  description = '5G use-case testing and red-team/blue-team isolated simulation cluster inside KL University R&D Block.' WHERE code = 'LAB-SEC-402';

UPDATE resources SET name = 'Peacock Hall (Main Auditorium)', code = 'HALL-PEA-01', building = 'Central Block', floor = 'Ground Floor', room_number = 'CB-PEA', capacity = 300,
  description = 'Signature air-conditioned Peacock Hall at KL Green Fields for Ph.D. vivas, national conferences, guest lectures, and placement talks.' WHERE code = 'HALL-INN-101';

UPDATE resources SET name = 'KLBS Executive Amphitheater', code = 'HALL-KLBS-200', building = 'KLBS Block', floor = '2nd Floor', room_number = 'KLBS-200',
  description = 'KL Business School tiered case-study amphitheater ideal for pitch days, leadership panels, and symposiums.' WHERE code = 'HALL-KEY-200';

UPDATE resources SET name = 'Rose Hall (Seminar Suite)', code = 'HALL-ROS-02', building = 'C-Block', floor = '1st Floor', room_number = 'C-ROS', capacity = 180,
  description = 'Acoustic air-conditioned Rose Hall featuring dual laser projection and lecture capture for technical workshops and club events.' WHERE code = 'MTG-SKY-305';

UPDATE resources SET name = 'Jasmine Hall (Conference Room)', code = 'HALL-JAS-03', building = 'R&D Block', floor = '3rd Floor', room_number = 'R-JAS', capacity = 120,
  description = 'Modern Jasmine Hall equipped for doctoral defenses, faculty advisory meetings, and industry collaboration talks.' WHERE code = 'MTG-MAX-112';

UPDATE resources SET name = 'M-Block Fab Lab & Makerspace', code = 'FAB-M-108', building = 'M-Block', floor = '1st Floor', room_number = 'M-108',
  description = 'Prototyping bay with modular steel worktables, 3D printing docks, CNC stations, and project lockers in KL M-Block.' WHERE code = 'DEV-CAP-108';

UPDATE resources SET name = 'VLSI & IoT Sprint Bay', code = 'LAB-VLSI-R310', building = 'R&D Block', floor = '3rd Floor', room_number = 'R-310',
  description = 'VLSI, MEMS & IoT workbench zone with ESD mats, soldering fume extractors, and logic analyzers.' WHERE code = 'DEV-ROB-210';

UPDATE resources SET name = 'Portable 4K Projector Kit (AV Desk)', code = 'EQP-PRJ-01', building = 'Central Block', floor = 'Ground Floor', room_number = 'AV-01', capacity = 6,
  description = 'Pool of 6 high-lumen portable 4K laser projectors with HDMI/USB-C kits dispatched from the KL Central AV Desk.' WHERE code = 'EQP-PRJ-01';

UPDATE resources SET name = 'Wireless Audio & Mic Pack (SAC/AV)', code = 'EQP-AUD-02', building = 'SAC Complex', floor = 'Ground Floor', room_number = 'SAC-AV2', capacity = 8,
  description = 'Dual-channel UHF lapel & handheld microphone kits with portable mixers for Peacock/Rose/Jasmine Halls and OAT events.' WHERE code = 'EQP-AUD-02';

UPDATE resources SET name = 'Precision Oscilloscope & Signal Kit', code = 'EQP-OSC-03', building = 'R&D Block', floor = '2nd Floor', room_number = 'R-202', capacity = 6,
  description = '200MHz 4-channel digital storage oscilloscopes with calibrated probes for ECE/EEE lab teams.' WHERE code = 'EQP-OSC-03';

-- 7. Insert 6 additional iconic KL University Green Fields venues
INSERT INTO resources (
    name, code, category_id, department_id, building, floor, room_number, capacity, booking_mode,
    description, facilities, booking_rules, image_url, gallery_urls,
    min_booking_minutes, max_booking_minutes, slot_increment_minutes, requires_approval, max_advance_days, status
) VALUES
(
    'Open Air Theatre (OAT)', 'OAT-SAC-01',
    (SELECT id FROM resource_categories WHERE slug = 'sports-sac'),
    (SELECT id FROM departments WHERE code = 'SAC'),
    'OAT Grounds', 'Ground Level', 'OAT-MAIN', 4500, 'EXCLUSIVE',
    'Iconic 4,500-seat Open Air Theatre at KL Green Fields hosting Surabhi, Samyak, hackathons, and university-wide cultural nights.',
    '["4500 Amphitheater Seats","Concert Stage Rig","LED Backdrop Grid","Floodlighting","Green Rooms"]',
    'Requires approval from SAC & Campus Administration. Noise compliance strictly enforced after 21:30.',
    '/images/seminar-hall.jpg', '["/images/seminar-hall.jpg"]', 60, 360, 30, TRUE, 60, 'ACTIVE'
),
(
    'Central Library Discussion Pods (KOHA)', 'LIB-POD-01',
    (SELECT id FROM resource_categories WHERE slug = 'library-incubation'),
    (SELECT id FROM departments WHERE code = 'KLU'),
    'Central Library', '2nd Floor', 'LIB-204', 16, 'SHARED_CAPACITY',
    'Green-building air-conditioned study and group discussion pods inside KLEF Central Library (RFID & KOHA automated, 2,700-user hub).',
    '["16 Pod Seats","Silent Acoustic Glass","RFID Smart Entry","Power & USB-C","Digital Journal Access"]',
    'Maintain library decorum. Max 3-hour slot per group; automatic release after 15-min no-show.',
    '/images/meeting-space.jpg', '["/images/meeting-space.jpg"]', 30, 180, 30, FALSE, 14, 'ACTIVE'
),
(
    'ACIC-KL Startups Incubation Lounge', 'INC-ACIC-01',
    (SELECT id FROM resource_categories WHERE slug = 'library-incubation'),
    (SELECT id FROM departments WHERE code = 'ACIC'),
    'R&D Block', '1st Floor', 'R-109', 12, 'SHARED_CAPACITY',
    'Atal Community Innovation Centre (AIM, NITI Aayog) co-working & pitch lounge supporting KL student founders and KLTIF teams.',
    '["12 Founder Desks","Pitch Display Wall","Mentor Booths","High-Speed Fiber","Whiteboard Glass"]',
    'Reserve individual founder seats or sprint pods for prototype demos and startup mentoring.',
    '/images/meeting-space.jpg', '["/images/meeting-space.jpg"]', 60, 240, 30, FALSE, 21, 'ACTIVE'
),
(
    'SAC eSports & Digital Studio', 'SAC-ESP-02',
    (SELECT id FROM resource_categories WHERE slug = 'sports-sac'),
    (SELECT id FROM departments WHERE code = 'SAC'),
    'SAC Complex', '1st Floor', 'SAC-105', 20, 'SHARED_CAPACITY',
    'Student Activity Center high-refresh gaming, XR testing, and media streaming arena operated for KL eSports and creator clubs.',
    '["20 Gaming Rigs","240Hz Monitors","Streaming Booth","Low-Latency Fiber","Audio Mixer"]',
    'Book individual rigs or tournament lanes. Club events require coordinator endorsement.',
    '/images/computer-lab.jpg', '["/images/computer-lab.jpg"]', 60, 240, 30, FALSE, 14, 'ACTIVE'
),
(
    'Indoor Stadium Badminton Courts', 'SPT-BAD-01',
    (SELECT id FROM resource_categories WHERE slug = 'sports-sac'),
    (SELECT id FROM departments WHERE code = 'KLU'),
    'Indoor Stadium', 'Main Arena', 'IS-CRT', 8, 'SHARED_CAPACITY',
    'Synthetic indoor badminton courts inside KL Indoor Stadium adjacent to the gymnasium and table tennis hall.',
    '["8 Synthetic Courts","LED Arena Lighting","Drinking Water","Locker Access","Scoreboards"]',
    'Non-marking indoor shoes mandatory. Reserve 1 court per seat.',
    '/images/meeting-space.jpg', '["/images/meeting-space.jpg"]', 60, 120, 30, FALSE, 7, 'ACTIVE'
),
(
    'Biomechanics & Vision Computing Suite', 'LAB-BVC-R402',
    (SELECT id FROM resource_categories WHERE slug = 'computer-labs'),
    (SELECT id FROM departments WHERE code = 'AIDS'),
    'R&D Block', '4th Floor', 'R-402', 10, 'SHARED_CAPACITY',
    'Specialized computer vision, motion-capture, and biomechanics research lab inside KL University R&D Block.',
    '["10 Vision Nodes","Depth Cameras","Thermal Sensors","Calibration Rig","GPU Compute"]',
    'Research scholars and faculty-endorsed teams only. Requires approval.',
    '/images/equipment-lab.jpg', '["/images/equipment-lab.jpg"]', 60, 240, 30, TRUE, 21, 'ACTIVE'
);

-- Seed operating hours for the 6 new KL venues
INSERT INTO resource_schedules (resource_id, day_of_week, open_time, close_time, is_closed)
SELECT r.id, d.day_of_week,
       CASE WHEN d.day_of_week = 'SUNDAY' THEN '09:00:00' ELSE '08:00:00' END,
       CASE WHEN d.day_of_week = 'SUNDAY' THEN '18:00:00' ELSE '22:00:00' END,
       FALSE
FROM resources r
CROSS JOIN (
    SELECT 'MONDAY' AS day_of_week
    UNION ALL SELECT 'TUESDAY'
    UNION ALL SELECT 'WEDNESDAY'
    UNION ALL SELECT 'THURSDAY'
    UNION ALL SELECT 'FRIDAY'
    UNION ALL SELECT 'SATURDAY'
    UNION ALL SELECT 'SUNDAY'
) d
WHERE r.code IN ('OAT-SAC-01','LIB-POD-01','INC-ACIC-01','SAC-ESP-02','SPT-BAD-01','LAB-BVC-R402');

-- 8. Internally pair major Halls/OAT with AV Companion Equipment
INSERT INTO resource_companions (resource_id, companion_resource_id, reason)
SELECT h.id, e.id, 'Recommended audio kit for auditorium & hall sessions'
FROM resources h JOIN resources e ON e.code = 'EQP-AUD-02'
WHERE h.code IN ('HALL-PEA-01','HALL-ROS-02','HALL-JAS-03','OAT-SAC-01','HALL-KLBS-200');

INSERT INTO resource_companions (resource_id, companion_resource_id, reason)
SELECT h.id, e.id, 'Backup 4K laser projection kit for workshops'
FROM resources h JOIN resources e ON e.code = 'EQP-PRJ-01'
WHERE h.code IN ('HALL-PEA-01','HALL-ROS-02','HALL-JAS-03','LAB-CLD-C204');

INSERT INTO resource_companions (resource_id, companion_resource_id, reason)
SELECT h.id, e.id, 'Calibrated oscilloscope bundle for hardware testing'
FROM resources h JOIN resources e ON e.code = 'EQP-OSC-03'
WHERE h.code IN ('LAB-VLSI-R310','FAB-M-108');

-- 9. Seed real KL University SAC Clubs
INSERT INTO campus_clubs (code, name, category, building, description, lead_email, accent_color, member_count) VALUES
('ZEROONE', 'ZeroOne Code Club', 'TECHNOLOGY', 'C-Block', 'Competitive programming, full-stack engineering sprints, and algorithmic bootcamps at KL SAC.', 'zeroone@kluniversity.in', '#0047AB', 420),
('KL-GLUG', 'KL GNU/Linux Users Group', 'OPEN_SOURCE', 'C-Block', 'Open-source Linux workshops, DevOps labs, and campus infrastructure hack nights.', 'glug@kluniversity.in', '#1462E8', 210),
('ACIC-ECELL', 'Innovation & E-Cell (ACIC)', 'ENTREPRENEURSHIP', 'R&D Block', 'Startup mentoring, pitch decks, and prototyping supported by ACIC-KL Startups Foundation.', 'ecell@kluniversity.in', '#24F08E', 315),
('KL-ESPORTS', 'KL eSports & XR Club', 'GAMING', 'SAC Complex', 'University-wide eSports leagues, Unity/Unreal game jams, and XR showcases.', 'esports@kluniversity.in', '#002D72', 280),
('RUBIX', 'Rubix Logic & AI Guild', 'RESEARCH', 'R&D Block', 'Problem solving, generative AI paper reading groups, and Kaggle sprints.', 'rubix@kluniversity.in', '#009E56', 195),
('KL-CULT', 'Swaram Music & Performing Arts', 'CULTURAL', 'OAT Grounds', 'Cultural performances, Open Air Theatre showcases, and Surabhi fest productions.', 'sac@kluniversity.in', '#2F80FF', 360);
