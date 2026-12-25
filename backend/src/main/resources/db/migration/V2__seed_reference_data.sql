-- ============================================================================
-- SlotSync Reference Seed Data (V2)
-- Non-sensitive campus catalog: departments, categories, 12 resources, schedules.
-- NOTE: User accounts (student/faculty/admin) are NOT seeded with hardcoded
-- passwords in SQL. See DemoDataSeeder and .env.example for secure seeding.
-- ============================================================================

INSERT INTO departments (code, name, building, description) VALUES
('CSE', 'Computer Science & Engineering', 'Turing Block', 'Computing labs, AI clusters, systems research, and software engineering studios.'),
('ECE', 'Electronics & Communication Engineering', 'Maxwell Hall', 'Embedded systems, RF testing, IoT workbenches, and signal processing labs.'),
('MECH', 'Mechanical Engineering', 'Newton Wing', 'CAD/CAM design suites, robotics prototyping bays, and fabrication equipment.'),
('BUS', 'School of Management', 'Keynes Atrium', 'Executive seminar halls, case-study rooms, and conference suites.'),
('DES', 'Design & Media Studies', 'Bauhaus Center', 'Multimedia production studios, AV presentation kits, and creative pods.'),
('GEN', 'Central Campus Services', 'Innovation Hub', 'Cross-departmental halls, study spaces, and shared university equipment.');

INSERT INTO resource_categories (name, slug, description, icon, color_hex, requires_approval_default) VALUES
('Computer Laboratories', 'computer-labs', 'High-performance computing labs with GPU workstations and specialized software.', 'Monitor', '#5145CD', FALSE),
('Seminar Halls', 'seminar-halls', 'Auditoriums and tiered halls equipped for lectures, defenses, and conferences.', 'Presentation', '#2563EB', TRUE),
('Meeting Rooms', 'meeting-rooms', 'Glass-walled collaboration rooms for sprint reviews, thesis advising, and team syncs.', 'Users', '#06B6D4', FALSE),
('Project Development Spaces', 'project-spaces', 'Maker bays and innovation pods designed for capstone and hackathon teams.', 'Cpu', '#10B981', FALSE),
('Presentation Equipment', 'presentation-equipment', 'Portable 4K laser projectors, wireless microphones, and clicker kits.', 'Projector', '#F59E0B', FALSE),
('Shared Electronic Equipment', 'electronic-equipment', 'Oscilloscopes, logic analyzers, IoT dev kits, and camera production rigs.', 'Zap', '#8B5CF6', TRUE);

INSERT INTO resources (
    name, code, category_id, department_id, building, floor, room_number, capacity, booking_mode,
    description, facilities, booking_rules, image_url, gallery_urls,
    min_booking_minutes, max_booking_minutes, slot_increment_minutes, requires_approval, max_advance_days, status
) VALUES
(
    'AI & Deep Learning Lab', 'LAB-AI-301',
    (SELECT id FROM resource_categories WHERE slug = 'computer-labs'),
    (SELECT id FROM departments WHERE code = 'CSE'),
    'Turing Block', '3rd Floor', 'TB-301', 24, 'SHARED_CAPACITY',
    'GPU-accelerated workstation cluster featuring dual 4K displays, RTX workstations, and high-speed campus fiber for ML training and coursework.',
    '["24 GPU Workstations","Dual 4K Monitors","10Gbps Fiber","Air Conditioning","Smart Whiteboard","Power Strips"]',
    'Reserve individual workstation seats or team benches. Check in within 15 minutes using your QR pass. No food or open drinks near racks.',
    '/images/computer-lab.jpg', '["/images/computer-lab.jpg","/images/meeting-space.jpg"]',
    30, 240, 30, FALSE, 21, 'ACTIVE'
),
(
    'Cloud & Systems Engineering Lab', 'LAB-SYS-204',
    (SELECT id FROM resource_categories WHERE slug = 'computer-labs'),
    (SELECT id FROM departments WHERE code = 'CSE'),
    'Turing Block', '2nd Floor', 'TB-204', 32, 'EXCLUSIVE',
    'Dedicated lab environment equipped with Linux/Windows dual-boot hosts, isolated VLAN sandbox racks, and instructor projection wall.',
    '["32 Dual-Boot PCs","Isolated VLAN Racks","4K Laser Projector","Acoustic Panels","UPS Backup"]',
    'Exclusive reservation for lab sessions, workshops, and coding assessments. Maximum 4-hour consecutive reservation.',
    '/images/computer-lab.jpg', '["/images/computer-lab.jpg"]',
    60, 240, 30, FALSE, 30, 'ACTIVE'
),
(
    'Cybersecurity Sandbox Lab', 'LAB-SEC-402',
    (SELECT id FROM resource_categories WHERE slug = 'computer-labs'),
    (SELECT id FROM departments WHERE code = 'CSE'),
    'Turing Block', '4th Floor', 'TB-402', 12, 'SHARED_CAPACITY',
    'Air-gapped red-team / blue-team simulation stations with hardware firewalls and network tap monitors for authorized security coursework.',
    '["12 Sandbox Nodes","Hardware Firewalls","Packet Capture Monitors","Biometric Entry","Whiteboard Wall"]',
    'Authorized campus use only. All exercises must remain within the isolated lab subnet.',
    '/images/computer-lab.jpg', '["/images/computer-lab.jpg","/images/equipment-lab.jpg"]',
    60, 180, 30, TRUE, 14, 'ACTIVE'
),
(
    'Main Innovation Seminar Hall', 'HALL-INN-101',
    (SELECT id FROM resource_categories WHERE slug = 'seminar-halls'),
    (SELECT id FROM departments WHERE code = 'GEN'),
    'Innovation Hub', '1st Floor', 'IH-101', 180, 'EXCLUSIVE',
    'Flagship tiered auditorium with oak acoustic paneling, dual recessed cinema screens, stage lighting, and hybrid lecture-capture cameras.',
    '["180 Tiered Seats","Dual 4K Screens","Wireless Lapel Mics","PTZ Capture Cameras","Stage Lighting","Wheelchair Accessible"]',
    'Requires administrative approval. Submit bookings at least 48 hours ahead for department events and guest lectures.',
    '/images/seminar-hall.jpg', '["/images/seminar-hall.jpg","/images/meeting-space.jpg"]',
    60, 300, 30, TRUE, 60, 'ACTIVE'
),
(
    'Keynes Executive Auditorium', 'HALL-KEY-200',
    (SELECT id FROM resource_categories WHERE slug = 'seminar-halls'),
    (SELECT id FROM departments WHERE code = 'BUS'),
    'Keynes Atrium', '2nd Floor', 'KA-200', 90, 'EXCLUSIVE',
    'Modern case-study amphitheater ideal for thesis defenses, entrepreneurship pitch days, and invited industry panels.',
    '["90 Ergonomic Seats","Dolby Voice Array","Recording Suite","Digital Podium","Climate Control"]',
    'Faculty or club organizer endorsement recommended. Leave podium microphones charging after use.',
    '/images/seminar-hall.jpg', '["/images/seminar-hall.jpg"]',
    60, 240, 30, TRUE, 45, 'ACTIVE'
),
(
    'Skyline Collaboration Room A', 'MTG-SKY-305',
    (SELECT id FROM resource_categories WHERE slug = 'meeting-rooms'),
    (SELECT id FROM departments WHERE code = 'GEN'),
    'Innovation Hub', '3rd Floor', 'IH-305', 10, 'EXCLUSIVE',
    'Sunlit glass conference room with 65-inch interactive display, beamforming microphone bar, and floor-to-ceiling dry-erase glass.',
    '["65\" Touch Display","Zoom Rooms Bar","Glass Whiteboard","USB-C Hub","Natural Daylight","Wi-Fi 6E"]',
    'Keep volume considerate of adjacent pods. Cancel at least 30 minutes prior if plans change to release slot to the queue.',
    '/images/meeting-space.jpg', '["/images/meeting-space.jpg","/images/seminar-hall.jpg"]',
    30, 180, 30, FALSE, 14, 'ACTIVE'
),
(
    'Maxwell Faculty Huddle B', 'MTG-MAX-112',
    (SELECT id FROM resource_categories WHERE slug = 'meeting-rooms'),
    (SELECT id FROM departments WHERE code = 'ECE'),
    'Maxwell Hall', '1st Floor', 'MH-112', 6, 'EXCLUSIVE',
    'Quiet acoustic meeting suite tuned for advising sessions, research standups, and remote interviews.',
    '["Acoustic Glass","55\" 4K Monitor","Studio Webcam","Ergonomic Seating","Power Dock"]',
    'No unattended belongings. Automatic release if no check-in occurs within 15 minutes.',
    '/images/meeting-space.jpg', '["/images/meeting-space.jpg"]',
    30, 120, 30, FALSE, 14, 'ACTIVE'
),
(
    'Capstone Build Pod Alpha', 'DEV-CAP-108',
    (SELECT id FROM resource_categories WHERE slug = 'project-spaces'),
    (SELECT id FROM departments WHERE code = 'MECH'),
    'Newton Wing', '1st Floor', 'NW-108', 8, 'SHARED_CAPACITY',
    'Flexible prototyping bay with modular steel worktables, overhead power reels, Kanban boards, and secure project lockers.',
    '["8 Workbench Seats","Overhead Power","Project Lockers","Kanban Glass Board","3D Print Dock","Ventilation"]',
    'Book individual workbench seats or reserve multiple seats for your capstone squad. Clean workbench surface before departure.',
    '/images/meeting-space.jpg', '["/images/meeting-space.jpg","/images/equipment-lab.jpg"]',
    60, 360, 30, FALSE, 21, 'ACTIVE'
),
(
    'Robotics & IoT Sprint Bay', 'DEV-ROB-210',
    (SELECT id FROM resource_categories WHERE slug = 'project-spaces'),
    (SELECT id FROM departments WHERE code = 'ECE'),
    'Maxwell Hall', '2nd Floor', 'MH-210', 6, 'SHARED_CAPACITY',
    'Dedicated electronics build space equipped with anti-static mats, soldering fume extractors, and overhead motion-test clearance.',
    '["6 ESD Benches","Fume Extractors","DC Power Supplies","Logic Analyzers","Test Arena"]',
    'Safety goggles required during soldering. Complete tool return checklist before QR checkout.',
    '/images/equipment-lab.jpg', '["/images/equipment-lab.jpg","/images/meeting-space.jpg"]',
    60, 240, 30, FALSE, 21, 'ACTIVE'
),
(
    'Portable 4K Laser Projector Kit', 'EQP-PRJ-01',
    (SELECT id FROM resource_categories WHERE slug = 'presentation-equipment'),
    (SELECT id FROM departments WHERE code = 'DES'),
    'Bauhaus Center', 'Ground Floor', 'BC-014', 4, 'SHARED_CAPACITY',
    'Pool of 4 ultra-bright 5000-lumen portable 4K laser projectors packed in rolling Pelican cases with HDMI/USB-C adapters and laser remotes.',
    '["4K Laser Output","5000 Lumens","HDMI + USB-C Kit","Pelican Travel Case","Wireless Presenter"]',
    'Each seat reserves 1 complete projector kit. Pick up and return at Bauhaus Media Desk during operating hours.',
    '/images/equipment-lab.jpg', '["/images/equipment-lab.jpg"]',
    60, 360, 30, FALSE, 14, 'ACTIVE'
),
(
    'Wireless Conferencing Audio Pack', 'EQP-AUD-02',
    (SELECT id FROM resource_categories WHERE slug = 'presentation-equipment'),
    (SELECT id FROM departments WHERE code = 'DES'),
    'Bauhaus Center', 'Ground Floor', 'BC-015', 5, 'SHARED_CAPACITY',
    'Dual-channel UHF lapel and handheld microphone kits paired with portable mixers for seminars, hackathons, and recorded panels.',
    '["Dual UHF Mics","Portable Mixer","Backup Batteries","XLR Cables","Hard Case"]',
    'Each seat reserves 1 microphone kit. Batteries checked before every dispatch.',
    '/images/equipment-lab.jpg', '["/images/equipment-lab.jpg"]',
    60, 240, 30, FALSE, 14, 'ACTIVE'
),
(
    'Precision Oscilloscope & Signal Kit', 'EQP-OSC-03',
    (SELECT id FROM resource_categories WHERE slug = 'electronic-equipment'),
    (SELECT id FROM departments WHERE code = 'ECE'),
    'Maxwell Hall', '2nd Floor', 'MH-202', 4, 'SHARED_CAPACITY',
    '200MHz 4-channel digital storage oscilloscopes bundled with calibrated probes, waveform generators, and breadboard kits.',
    '["200MHz 4-Ch Scope","Calibrated Probes","Waveform Generator","Multimeter","Anti-Static Case"]',
    'Requires lab advisor or admin approval. Probe calibration damage must be reported immediately.',
    '/images/equipment-lab.jpg', '["/images/equipment-lab.jpg","/images/computer-lab.jpg"]',
    60, 240, 30, TRUE, 14, 'ACTIVE'
);

-- Seed Mon-Sat (08:00-22:00) and Sun (09:00-18:00) operating schedules for all 12 resources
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
) d;
