-- ============================================================================
-- SlotSync KL University (KLEF) Green Fields, Vaddeswaram Full Catalog (V9)
-- Adds 7 academic departments, 3 specialized categories, 27 real campus venues
-- (bringing catalog from 18 -> 45 spaces), bespoke local photography links,
-- Mon-Sun operating schedules, and smart AV/equipment companion pairings.
-- Compatible with MySQL 8.0+ / 9.x (InnoDB) & H2 MySQL mode.
-- ============================================================================

-- 1. Additional KL University Departments
INSERT INTO departments (code, name, building, description) VALUES
('EEE', 'Electrical & Electronics Engineering', 'E-Block (EEE)', 'Power systems, electrical machinery, renewable energy, and smart grid labs.'),
('CIVIL', 'Civil Engineering', 'Civil Block', 'Structural engineering, geotechnical testing, surveying, and concrete labs.'),
('BT', 'Bio-Technology & Life Sciences', 'BT & Life Sciences', 'Bioprocess engineering, genetic research, microbiology, and biochemistry.'),
('FED', 'Freshman Engineering Department (FED)', 'FED Block', 'First-year engineering physics, chemistry, programming, and communication labs.'),
('ARCH', 'KL College of Architecture', 'Law & Arch Wing', 'Drafting studios, model-making workshops, and material museums.'),
('LAW', 'KL College of Law', 'Law & Arch Wing', 'Moot court advocacy hall, legal aid clinic, and seminar rooms.'),
('PHARM', 'KL College of Pharmacy', 'Pharmacy Wing', 'PCI-compliant pharmaceutics, pharmacology, and pharmaceutical analysis labs.');

-- 2. Additional Resource Categories
INSERT INTO resource_categories (name, slug, description, icon, color_hex, requires_approval_default) VALUES
('Research & Wet Labs', 'research-wet-labs', 'DST-FIST, CIF, biotechnology, chemistry, and pharmaceutical research suites.', 'FlaskConical', '#0EA5E9', TRUE),
('Media & Broadcast Studios', 'media-studios', 'Lecture capturing, cinema cameras, podcasting, and hybrid production rooms.', 'Video', '#2563EB', TRUE),
('Design & Moot Court', 'design-moot-court', 'Architecture drafting studios, critique zones, and Law Moot Court halls.', 'Compass', '#009E56', TRUE);

-- 3. Upgrade existing flagship venue photos to new bespoke photographs
UPDATE resources SET image_url = '/images/convention-center.jpg', gallery_urls = '["/images/convention-center.jpg","/images/seminar-hall.jpg"]'
WHERE code = 'HALL-PEA-01';

UPDATE resources SET image_url = '/images/indoor-stadium.jpg', gallery_urls = '["/images/indoor-stadium.jpg","/images/university-gym.jpg"]'
WHERE code = 'SPT-BAD-01';

UPDATE resources SET image_url = '/images/library-reading-hall.jpg', gallery_urls = '["/images/library-reading-hall.jpg","/images/meeting-space.jpg"]'
WHERE code = 'LIB-POD-01';

UPDATE resources SET image_url = '/images/robotics-workshop.jpg', gallery_urls = '["/images/robotics-workshop.jpg","/images/equipment-lab.jpg"]'
WHERE code = 'FAB-M-108';

-- 4. Insert 27 authentic KL University Green Fields, Vaddeswaram venues
INSERT INTO resources (
    name, code, category_id, department_id, building, floor, room_number, capacity, booking_mode,
    description, facilities, booking_rules, image_url, gallery_urls,
    min_booking_minutes, max_booking_minutes, slot_increment_minutes, requires_approval, max_advance_days, status
) VALUES
-- Grand Auditoriums & Seminar Halls
(
    'R&D Theater & Convention Center', 'HALL-RND-CONV',
    (SELECT id FROM resource_categories WHERE slug = 'seminar-halls'),
    (SELECT id FROM departments WHERE code = 'KLU'),
    'R&D Block', 'Ground Floor', 'RND-CONV', 2000, 'EXCLUSIVE',
    'Flagship 2,000-seat air-conditioned convention center inside R&D Block hosting national conferences, convocations, and keynote symposiums.',
    '["2000 Tiered Seats","Acoustic Wood Walls","LED Stage Backdrop","Line-Array Audio","Green Rooms","Hybrid Stream Feed"]',
    'Administrative approval required. Book companion wireless audio kit if running multi-speaker panels.',
    '/images/convention-center.jpg', '["/images/convention-center.jpg","/images/seminar-hall.jpg"]',
    60, 480, 30, TRUE, 90, 'ACTIVE'
),
(
    'Main Indoor Auditorium', 'HALL-AUD-1500',
    (SELECT id FROM resource_categories WHERE slug = 'seminar-halls'),
    (SELECT id FROM departments WHERE code = 'KLU'),
    'Central Block', 'Ground Floor', 'CB-AUD', 1500, 'EXCLUSIVE',
    '1,500-seat fully equipped indoor auditorium used for Samyak & Surabhi flagship sessions, placement drives, and university assemblies.',
    '["1500 Plush Seats","Dual Laser Projectors","Stage Lighting Rig","Concert PA System","VIP Balcony"]',
    'Requires administrative approval at least 3 days in advance.',
    '/images/convention-center.jpg', '["/images/convention-center.jpg"]',
    60, 480, 30, TRUE, 90, 'ACTIVE'
),
(
    'Large AC Seminar Hall (C-400)', 'HALL-SEM-400',
    (SELECT id FROM resource_categories WHERE slug = 'seminar-halls'),
    (SELECT id FROM departments WHERE code = 'CSE'),
    'C-Block', '4th Floor', 'C-400', 400, 'EXCLUSIVE',
    'High-capacity 400-seat air-conditioned departmental seminar hall ideal for technical bootcamps, hackathons, and pre-placement talks.',
    '["400 AC Seats","Dual 4K Screens","Wireless Mics","Podium Control","Recording Feed"]',
    'Approval required for multi-department gatherings.',
    '/images/seminar-hall.jpg', '["/images/seminar-hall.jpg","/images/convention-center.jpg"]',
    60, 360, 30, TRUE, 45, 'ACTIVE'
),
(
    'Non-AC Assembly Seminar Hall', 'HALL-SEM-550',
    (SELECT id FROM resource_categories WHERE slug = 'seminar-halls'),
    (SELECT id FROM departments WHERE code = 'FED'),
    'FED Block', '1st Floor', 'FED-550', 550, 'EXCLUSIVE',
    'Traditional 550-seat spacious assembly seminar hall catering to freshman orientations, quizzes, and large cohort lectures.',
    '["550 Seats","PA Sound System","Stage Podium","High-Ventilation Hall","LCD Projection"]',
    'Requires faculty/admin endorsement for student club events.',
    '/images/seminar-hall.jpg', '["/images/seminar-hall.jpg"]',
    60, 300, 30, TRUE, 30, 'ACTIVE'
),
(
    'English Language & Comm. Seminar Hall', 'HALL-ENG-150',
    (SELECT id FROM resource_categories WHERE slug = 'seminar-halls'),
    (SELECT id FROM departments WHERE code = 'FED'),
    'FED Block', '2nd Floor', 'FED-205', 150, 'EXCLUSIVE',
    'Air-conditioned 150-seat communication and literature seminar hall equipped with LCD projection and acoustic PA reinforcement.',
    '["150 AC Seats","LCD Projector","PA Microphones","Group Discussion Risers","Smart Board"]',
    'Available for soft-skills workshops, debates, and guest talks.',
    '/images/seminar-hall.jpg', '["/images/seminar-hall.jpg","/images/meeting-space.jpg"]',
    60, 240, 30, FALSE, 21, 'ACTIVE'
),

-- R&D Block Centers of Excellence & Incubation
(
    'Central Instrumentation Facility (CIF / DST-FIST)', 'LAB-CIF-R102',
    (SELECT id FROM resource_categories WHERE slug = 'research-wet-labs'),
    (SELECT id FROM departments WHERE code = 'ECE'),
    'R&D Block', '1st Floor', 'R-102', 12, 'SHARED_CAPACITY',
    'DST-FIST supported analytical instrumentation hub with XRD, FESEM, HPLC, and FTIR testing benches for doctoral and funded projects.',
    '["XRD & FTIR Systems","HPLC Testing Stations","ESD Bench Zones","Calibrated Logging PCs","Lab Safety Gear"]',
    'Faculty or research scholar approval required. Wear lab coat and safety goggles.',
    '/images/biotech-lab.jpg', '["/images/biotech-lab.jpg","/images/equipment-lab.jpg"]',
    60, 240, 30, TRUE, 21, 'ACTIVE'
),
(
    'RF, Microwave & Antennas Research Lab', 'LAB-RF-R208',
    (SELECT id FROM resource_categories WHERE slug = 'research-wet-labs'),
    (SELECT id FROM departments WHERE code = 'ECE'),
    'R&D Block', '2nd Floor', 'R-208', 16, 'SHARED_CAPACITY',
    'Dedicated RF, microwave, and antenna characterization center equipped with vector network analyzers and anechoic test chambers.',
    '["Vector Network Analyzers","Anechoic Test Rig","Spectrum Analyzers","Coaxial Calibration Kits","Shielded Benches"]',
    'Reserve individual test benches. Approval required.',
    '/images/equipment-lab.jpg', '["/images/equipment-lab.jpg"]',
    60, 240, 30, TRUE, 21, 'ACTIVE'
),
(
    'Electronic FAB Lab', 'LAB-EFAB-R115',
    (SELECT id FROM resource_categories WHERE slug = 'project-spaces'),
    (SELECT id FROM departments WHERE code = 'ECE'),
    'R&D Block', '1st Floor', 'R-115', 14, 'SHARED_CAPACITY',
    'Precision PCB milling, SMD reflow soldering, laser cutting, and rapid hardware prototyping facility inside R&D Block.',
    '["PCB Milling Machines","SMD Reflow Oven","Laser Cutter","Solder Stations","Component Drawers"]',
    'Safety induction required before operating milling or laser gear.',
    '/images/robotics-workshop.jpg', '["/images/robotics-workshop.jpg","/images/equipment-lab.jpg"]',
    60, 240, 30, FALSE, 14, 'ACTIVE'
),
(
    'MSME-BI & TBI Startup Prototyping Hub', 'INC-MSME-R120',
    (SELECT id FROM resource_categories WHERE slug = 'library-incubation'),
    (SELECT id FROM departments WHERE code = 'ACIC'),
    'R&D Block', '1st Floor', 'R-120', 18, 'SHARED_CAPACITY',
    'MSME Business Incubator and Technology Business Incubator co-working pods for student founders turning prototypes into patents.',
    '["18 Startup Desks","Pitch Conference Pod","Whiteboard Walls","High-Speed Fiber","Mentor Booths"]',
    'Book seats for startup sprints, patent clinics, or investor demo prep.',
    '/images/meeting-space.jpg', '["/images/meeting-space.jpg"]',
    60, 240, 30, FALSE, 21, 'ACTIVE'
),

-- Biotech, Pharmacy, Law & Architecture Wings
(
    'Bioprocess & Genetic Engineering Lab', 'LAB-BT-B201',
    (SELECT id FROM resource_categories WHERE slug = 'research-wet-labs'),
    (SELECT id FROM departments WHERE code = 'BT'),
    'BT & Life Sciences', '2nd Floor', 'B-201', 24, 'SHARED_CAPACITY',
    'Bio-Technology teaching and research lab supporting cell culture, microbiology, bioreactors, and molecular genetics.',
    '["Biosafety Flow Hoods","Optical Microscopes","PCR Thermal Cyclers","Bioreactor Vessels","Cold Storage"]',
    'Mandatory lab coat and supervisor endorsement required.',
    '/images/biotech-lab.jpg', '["/images/biotech-lab.jpg"]',
    60, 240, 30, TRUE, 14, 'ACTIVE'
),
(
    'Pharmaceutics & Analysis Lab (PCI)', 'LAB-PHM-P104',
    (SELECT id FROM resource_categories WHERE slug = 'research-wet-labs'),
    (SELECT id FROM departments WHERE code = 'PHARM'),
    'Pharmacy Wing', '1st Floor', 'P-104', 20, 'SHARED_CAPACITY',
    'PCI-compliant KL College of Pharmacy analytical laboratory equipped for formulation testing, titration, and spectroscopy.',
    '["UV Spectrophotometers","Dissolution Testers","Analytical Balances","Fume Cupboards","Clean Benches"]',
    'Authorized pharmacy practicals and supervised research only.',
    '/images/biotech-lab.jpg', '["/images/biotech-lab.jpg"]',
    60, 240, 30, TRUE, 14, 'ACTIVE'
),
(
    'KL Law Moot Court Hall', 'LAW-MOOT-01',
    (SELECT id FROM resource_categories WHERE slug = 'design-moot-court'),
    (SELECT id FROM departments WHERE code = 'LAW'),
    'Law & Arch Wing', '1st Floor', 'LA-MC1', 80, 'EXCLUSIVE',
    'Full-scale moot court hall featuring an elevated judges bench, podium lectern, counsel tables, microphones, and gallery seating.',
    '["Elevated Judges Bench","Counsel Mic Tables","80 Gallery Seats","Recording Audio","Law Library Access"]',
    'Used for moot court competitions, client counseling, and mock trials.',
    '/images/moot-court.jpg', '["/images/moot-court.jpg"]',
    60, 300, 30, TRUE, 45, 'ACTIVE'
),
(
    'Architecture Drafting & Model Studio', 'ARCH-STU-01',
    (SELECT id FROM resource_categories WHERE slug = 'design-moot-court'),
    (SELECT id FROM departments WHERE code = 'ARCH'),
    'Law & Arch Wing', '2nd Floor', 'LA-AR2', 36, 'SHARED_CAPACITY',
    'Sunlit open-plan design studio with angled drafting boards, balsa model-making bays, pin-up critique boards, and material library.',
    '["36 Drafting Tables","Model-Making Bay","Pin-Up Critique Walls","Material Library","Natural Skylights"]',
    'Book individual drafting desks or reserve critique walls for studio juries.',
    '/images/architecture-studio.jpg', '["/images/architecture-studio.jpg"]',
    60, 360, 30, FALSE, 21, 'ACTIVE'
),

-- Core Engineering Blocks (M-Block, E-Block, Civil, FED, C-Block)
(
    'Mechanical Workshop & Foundry Bay', 'LAB-MECH-M102',
    (SELECT id FROM resource_categories WHERE slug = 'project-spaces'),
    (SELECT id FROM departments WHERE code = 'MECH'),
    'M-Block', 'Ground Floor', 'M-102', 30, 'SHARED_CAPACITY',
    'Heavy-duty machine tools, lathe bays, welding booths, metrology stations, and thermodynamics test rigs inside KL M-Block.',
    '["CNC & Lathe Machines","Welding Booths","Metrology Gauges","Overhead Gantry","Safety Shields"]',
    'Closed-toe shoes and eye protection mandatory inside workshop bay.',
    '/images/robotics-workshop.jpg', '["/images/robotics-workshop.jpg"]',
    60, 240, 30, TRUE, 14, 'ACTIVE'
),
(
    'CAD/CAM & Robotics Mechatronics Studio', 'LAB-ROB-M206',
    (SELECT id FROM resource_categories WHERE slug = 'project-spaces'),
    (SELECT id FROM departments WHERE code = 'MECH'),
    'M-Block', '2nd Floor', 'M-206', 20, 'SHARED_CAPACITY',
    'Mechatronics prototyping arena with articulated robotic arms, rover test benches, SolidWorks/ANSYS workstations, and servo rigs.',
    '["Robotic Arm Cells","CAD/CAM Workstations","Rover Test Floor","3D Filament Racks","Oscilloscope Bench"]',
    'Ideal for robotics club builds, capstone demos, and mechatronics labs.',
    '/images/robotics-workshop.jpg', '["/images/robotics-workshop.jpg","/images/equipment-lab.jpg"]',
    60, 240, 30, FALSE, 21, 'ACTIVE'
),
(
    'EEE Power Systems & Machinery Lab', 'LAB-EEE-E104',
    (SELECT id FROM resource_categories WHERE slug = 'electronic-equipment'),
    (SELECT id FROM departments WHERE code = 'EEE'),
    'E-Block (EEE)', '1st Floor', 'E-104', 28, 'SHARED_CAPACITY',
    'Electrical machinery, smart-grid simulation, transformer test rigs, and renewable solar-wind inverter lab benches.',
    '["Motor-Generator Sets","Smart Grid Simulators","Transformer Test Rigs","Power Analyzers","Safety Breakers"]',
    'Supervised practicals and approved project teams only.',
    '/images/equipment-lab.jpg', '["/images/equipment-lab.jpg"]',
    60, 240, 30, TRUE, 14, 'ACTIVE'
),
(
    'Civil Structural & Geotech Testing Lab', 'LAB-CIV-CV101',
    (SELECT id FROM resource_categories WHERE slug = 'project-spaces'),
    (SELECT id FROM departments WHERE code = 'CIVIL'),
    'Civil Block', 'Ground Floor', 'CV-101', 24, 'SHARED_CAPACITY',
    'Universal testing machines, concrete curing tanks, soil mechanics shear rigs, and surveying total-station dispatch bay.',
    '["UTM 1000kN Machine","Concrete Mix Lab","Soil Shear Apparatus","Total Stations","Drafting Zone"]',
    'Book testing slots ahead for strength-of-materials and concrete cubes.',
    '/images/robotics-workshop.jpg', '["/images/robotics-workshop.jpg"]',
    60, 240, 30, TRUE, 14, 'ACTIVE'
),
(
    'FED Physics & Chemistry Lab', 'LAB-FED-PY101',
    (SELECT id FROM resource_categories WHERE slug = 'research-wet-labs'),
    (SELECT id FROM departments WHERE code = 'FED'),
    'FED Block', '1st Floor', 'FED-101', 30, 'SHARED_CAPACITY',
    'Foundational first-year optical physics, laser diffraction, titration, and electrochemistry practical stations.',
    '["Optical Benches","Spectrometers","Titration Stations","Fume Exhaust","Digital Scales"]',
    'Available for freshman batches and remedial practice sessions.',
    '/images/biotech-lab.jpg', '["/images/biotech-lab.jpg"]',
    60, 180, 30, FALSE, 14, 'ACTIVE'
),
(
    'FED Programming & IT Skills Lab', 'LAB-FED-IT105',
    (SELECT id FROM resource_categories WHERE slug = 'computer-labs'),
    (SELECT id FROM departments WHERE code = 'FED'),
    'FED Block', '1st Floor', 'FED-105', 60, 'EXCLUSIVE',
    '60-seat high-density freshman coding lab configured for C, Python, Data Structures, and competitive programming assessments.',
    '["60 Desktop Nodes","Gigabit LAN","Dual Smart Screens","AC Hall","Exam Lockdown Support"]',
    'Reserve exclusively for coding contests, assessments, or bridge courses.',
    '/images/computer-lab.jpg', '["/images/computer-lab.jpg"]',
    60, 240, 30, FALSE, 21, 'ACTIVE'
),
(
    'Oracle & Cisco Networking Academy Lab', 'LAB-NET-C308',
    (SELECT id FROM resource_categories WHERE slug = 'computer-labs'),
    (SELECT id FROM departments WHERE code = 'CSE'),
    'C-Block', '3rd Floor', 'C-308', 30, 'SHARED_CAPACITY',
    'Industry-partnered networking and database lab with Cisco router/switch pods, packet tracer rigs, and Oracle cloud sandboxes.',
    '["30 Networking Pods","Cisco Switch Racks","Oracle Cloud Sandbox","Smart Display","UPS Backup"]',
    'Book seats for CCNA practice, SQL labs, or cloud certifications.',
    '/images/computer-lab.jpg', '["/images/computer-lab.jpg"]',
    60, 240, 30, FALSE, 21, 'ACTIVE'
),

-- Media Studio, Library Reading Hall, Sports Grounds, Gym & SAC Cultural
(
    'Lecture Capturing & Media Studio', 'STU-MED-CB02',
    (SELECT id FROM resource_categories WHERE slug = 'media-studios'),
    (SELECT id FROM departments WHERE code = 'KLU'),
    'Central Block', '2nd Floor', 'CB-MED2', 8, 'EXCLUSIVE',
    'Sound-treated broadcast studio with 4K cinema cameras, green/cyclorama backdrop, softbox lighting, and podcasting suite.',
    '["4K Cinema Cameras","Acoustic Foam Room","Softbox Lighting Rig","Podcast Mic Booth","Switchboard Desk"]',
    'Ideal for MOOC recordings, club promos, interviews, and podcasts. Approval required.',
    '/images/media-studio.jpg', '["/images/media-studio.jpg","/images/equipment-lab.jpg"]',
    60, 240, 30, TRUE, 30, 'ACTIVE'
),
(
    'Central Library Digital Reading Hall', 'LIB-READ-02',
    (SELECT id FROM resource_categories WHERE slug = 'library-incubation'),
    (SELECT id FROM departments WHERE code = 'KLU'),
    'Central Library', '1st Floor', 'LIB-101', 120, 'SHARED_CAPACITY',
    'Expansive multi-story quiet reading hall with mezzanine stacks, power-enabled study desks, IEEE/Springer journal access, and Wi-Fi 6E.',
    '["120 Study Desks","Power & USB Outlets","E-Journal Terminals","Acoustic Mezzanine","RFID Check-In"]',
    'Silent study zone. Reserve desks up to 4 hours during exam weeks.',
    '/images/library-reading-hall.jpg', '["/images/library-reading-hall.jpg"]',
    60, 240, 30, FALSE, 14, 'ACTIVE'
),
(
    'Indoor Table Tennis, Chess & Carrom Zone', 'SPT-TT-02',
    (SELECT id FROM resource_categories WHERE slug = 'sports-sac'),
    (SELECT id FROM departments WHERE code = 'KLU'),
    'Indoor Stadium', 'Main Arena', 'IS-TT2', 20, 'SHARED_CAPACITY',
    'Dedicated indoor recreation wing inside the 30,000 sq ft KL Indoor Stadium featuring tournament TT tables, chess, and carrom boards.',
    '["Tournament TT Tables","Chess Boards","Carrom Arena","Bright LED Lighting","Spectator Gallery"]',
    'Bring own paddles when possible; maintain sportsmanship and return equipment.',
    '/images/indoor-stadium.jpg', '["/images/indoor-stadium.jpg"]',
    60, 120, 30, FALSE, 7, 'ACTIVE'
),
(
    'Cybex Fitness Center & Gymnasium', 'SPT-GYM-01',
    (SELECT id FROM resource_categories WHERE slug = 'sports-sac'),
    (SELECT id FROM departments WHERE code = 'KLU'),
    'Indoor Stadium', 'Upper Level', 'IS-GYM', 40, 'SHARED_CAPACITY',
    'Ultra-modern commercial-grade fitness center equipped with Cybex treadmills, ARC trainers, resistance lines, and free weights.',
    '["Cybex Cardio Row","Strength Machines","Dumbbell Racks","Rubber Flooring","Locker Rooms"]',
    'Clean indoor athletic shoes and gym towel mandatory.',
    '/images/university-gym.jpg', '["/images/university-gym.jpg"]',
    60, 120, 30, FALSE, 7, 'ACTIVE'
),
(
    'Cricket, Football & Hockey Ground + Nets', 'SPT-CRK-01',
    (SELECT id FROM resource_categories WHERE slug = 'sports-sac'),
    (SELECT id FROM departments WHERE code = 'KLU'),
    'Sports Grounds', 'Main Field', 'SG-MAIN', 1, 'EXCLUSIVE',
    'Standard full-size outdoor grass ground for cricket, football, and hockey matches alongside dedicated cricket practice nets.',
    '["Full-Size Turf Field","Cricket Practice Nets","Boundary Markings","Team Dugouts","Drinking Water"]',
    'Exclusive booking for inter-department tournaments & official team practice.',
    '/images/cricket-ground.jpg', '["/images/cricket-ground.jpg"]',
    60, 240, 30, TRUE, 30, 'ACTIVE'
),
(
    'Floodlit Outdoor Basketball Courts', 'SPT-BB-01',
    (SELECT id FROM resource_categories WHERE slug = 'sports-sac'),
    (SELECT id FROM departments WHERE code = 'KLU'),
    'Sports Grounds', 'West Courts', 'SG-BB1', 4, 'SHARED_CAPACITY',
    'Acrylic-surfaced outdoor basketball courts with stadium floodlighting for evening practice and inter-collegiate matches.',
    '["4 Standard Courts","Floodlight Poles","Acrylic Backboards","Scoreboard Area","Bleacher Seating"]',
    'Reserve 1 court slot per team (max 2 hours per booking).',
    '/images/basketball-court.jpg', '["/images/basketball-court.jpg"]',
    60, 120, 30, FALSE, 7, 'ACTIVE'
),
(
    'SAC Cultural, Dance & Music Studio', 'SAC-CLT-108',
    (SELECT id FROM resource_categories WHERE slug = 'sports-sac'),
    (SELECT id FROM departments WHERE code = 'SAC'),
    'SAC Complex', '1st Floor', 'SAC-108', 35, 'EXCLUSIVE',
    'Rehearsal studio for KL SAC cultural, music, theatre, and dance clubs preparing for Surabhi and national youth festivals.',
    '["Mirrored Practice Wall","Acoustic Soundproofing","Bluetooth PA Deck","Instrument Stands","Stage Markers"]',
    'Clean non-marking footwear required. Respect acoustic hours.',
    '/images/seminar-hall.jpg', '["/images/seminar-hall.jpg","/images/media-studio.jpg"]',
    60, 180, 30, FALSE, 14, 'ACTIVE'
);

-- 5. Operating schedules (Mon-Sun) for all 27 new venues
INSERT INTO resource_schedules (resource_id, day_of_week, open_time, close_time, is_closed)
SELECT r.id, d.day_of_week,
       CASE
           WHEN r.code IN ('SPT-GYM-01','SPT-CRK-01','SPT-BB-01') THEN '06:00:00'
           WHEN d.day_of_week = 'SUNDAY' THEN '09:00:00'
           ELSE '08:00:00'
       END,
       CASE
           WHEN r.code IN ('SPT-GYM-01','SPT-CRK-01','SPT-BB-01') THEN '21:00:00'
           WHEN d.day_of_week = 'SUNDAY' THEN '18:00:00'
           ELSE '22:00:00'
       END,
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
WHERE r.code IN (
    'HALL-RND-CONV','HALL-AUD-1500','HALL-SEM-400','HALL-SEM-550','HALL-ENG-150',
    'LAB-CIF-R102','LAB-RF-R208','LAB-EFAB-R115','INC-MSME-R120','LAB-BT-B201',
    'LAB-PHM-P104','LAW-MOOT-01','ARCH-STU-01','LAB-MECH-M102','LAB-ROB-M206',
    'LAB-EEE-E104','LAB-CIV-CV101','LAB-FED-PY101','LAB-FED-IT105','LAB-NET-C308',
    'STU-MED-CB02','LIB-READ-02','SPT-TT-02','SPT-GYM-01','SPT-CRK-01',
    'SPT-BB-01','SAC-CLT-108'
);

-- 6. Pair new auditoriums, moot court & media studio with AV/mic kits
INSERT INTO resource_companions (resource_id, companion_resource_id, reason)
SELECT h.id, e.id, 'Recommended wireless mic & mixer pack'
FROM resources h JOIN resources e ON e.code = 'EQP-AUD-02'
WHERE h.code IN ('HALL-RND-CONV','HALL-AUD-1500','HALL-SEM-400','HALL-SEM-550','LAW-MOOT-01','STU-MED-CB02');

INSERT INTO resource_companions (resource_id, companion_resource_id, reason)
SELECT h.id, e.id, 'Portable 4K laser projection backup kit'
FROM resources h JOIN resources e ON e.code = 'EQP-PRJ-01'
WHERE h.code IN ('HALL-RND-CONV','HALL-SEM-400','HALL-ENG-150','ARCH-STU-01');

INSERT INTO resource_companions (resource_id, companion_resource_id, reason)
SELECT h.id, e.id, 'Calibrated oscilloscope bundle for hardware testing'
FROM resources h JOIN resources e ON e.code = 'EQP-OSC-03'
WHERE h.code IN ('LAB-RF-R208','LAB-EFAB-R115','LAB-ROB-M206','LAB-EEE-E104');
