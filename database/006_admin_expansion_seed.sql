-- ============================================================
-- EduGuard AI — Administrator Demo Dataset Expansion
-- ============================================================
-- File        : 006_admin_expansion_seed.sql
-- Run order   : 6 of 6  →  run AFTER 001-005
-- Purpose     : Expand the existing seed dataset to a realistic
--               university-scale dataset for the Administrator
--               module demo, WITHOUT touching any existing rows.
--
-- Continues numbering from 002_seed.sql:
--   users:               35 .. 107   (new)
--   admins (role=admin): 5 new        -> total admin users = 7
--   professors:          8 new (ids 8-15) -> total professors = 15
--   students:            46 new (rows 22-67) -> total students = 67
--   courses:             15 new (ids 16-30)  -> total courses  = 30
--   intervention_plans:  6 new (ids 5-10)
--
-- Story:
--   - CS, AI, Data Science: strong departments (high GPA, high pass rate)
--   - Information Systems, Networks: mixed/average
--   - Software Engineering, Cybersecurity: weaker departments
--       (several High/Critical risk students, courses with high fail rates)
--   - HCI (dept 8): newly activated this term — first cohort of students,
--       one professor, two courses, mixed early results
-- ============================================================


-- ============================================================
-- 1. ADMIN STAFF (5 new admin users -> total 7 admin accounts)
-- ============================================================
INSERT INTO users (name, email, hashed_password, role) VALUES
('Mona Abdelrahman', 'm.abdelrahman@eduguard.edu',
 '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin'),  -- 35 Registrar
('Hassan El-Sayed',  'h.elsayed@eduguard.edu',
 '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin'),  -- 36 Finance Office
('Nadia Farouk',     'n.farouk@eduguard.edu',
 '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin'),  -- 37 Student Affairs
('Omar Khalil',      'o.khalil@eduguard.edu',
 '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin'),  -- 38 IT Operations
('Layla Mostafa',    'l.mostafa@eduguard.edu',
 '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin');  -- 39 Academic Affairs


-- ============================================================
-- 2. PROFESSORS (8 new -> professor ids 8-15, user_ids 40-47)
--    Covers all 8 departments with at least 2 professors each.
-- ============================================================
INSERT INTO users (name, email, hashed_password, role) VALUES
('Prof. Youssef Hamdy',   'y.hamdy@eduguard.edu',
 '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'professor'),  -- 40 CS
('Prof. Mariam Adel',     'm.adel@eduguard.edu',
 '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'professor'),  -- 41 AI
('Dr. Tarek Mansour',     't.mansour@eduguard.edu',
 '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'professor'),  -- 42 IS
('Dr. Heba Soliman',      'h.soliman@eduguard.edu',
 '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'professor'),  -- 43 Networks
('Prof. Ahmed Zaki',      'a.zaki@eduguard.edu',
 '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'professor'),  -- 44 SE (weak dept)
('Dr. Salma Tawfik',      's.tawfik@eduguard.edu',
 '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'professor'),  -- 45 Cybersecurity (weak dept)
('Dr. Karim Fathy',       'k.fathy@eduguard.edu',
 '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'professor'),  -- 46 Data Science
('Dr. Yasmin Roushdy',    'y.roushdy@eduguard.edu',
 '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'professor');  -- 47 HCI (new dept)

INSERT INTO professors (user_id, department_id, department, title, specialization, office_location, office_hours) VALUES
(40, 1, 'Computer Science',         'Assistant Professor', 'Operating Systems & Distributed Computing', 'CS Building, Room 110', 'Tue/Thu 1-3 PM'),  -- 8
(41, 2, 'Artificial Intelligence',  'Assistant Professor', 'Natural Language Processing',               'CS Building, Room 212', 'Mon/Wed 11-1 PM'),  -- 9
(42, 3, 'Information Systems',      'Associate Professor', 'Enterprise Systems & ERP',                  'IS Building, Room 204', 'Wed/Fri 10-12 PM'), -- 10
(43, 4, 'Computer Networks',        'Associate Professor', 'Wireless Networks & IoT',                   'NET Lab, Room 305',     'Mon/Thu 2-4 PM'),   -- 11
(44, 5, 'Software Engineering',     'Assistant Professor', 'Requirements Engineering & Testing',        'SE Building, Room 110', 'Tue/Wed 9-11 AM'),  -- 12
(45, 6, 'Cybersecurity',            'Assistant Professor', 'Network Security & Malware Analysis',        'SEC Lab, Room 204',     'Mon/Wed 1-3 PM'),   -- 13
(46, 7, 'Data Science',             'Assistant Professor', 'Big Data & Data Engineering',               'DS Building, Room 215', 'Thu/Fri 11-1 PM'),  -- 14
(47, 8, 'Human-Computer Interaction','Assistant Professor', 'UX Research & Interaction Design',          'HCI Studio, Room 101',  'Tue/Thu 3-5 PM');   -- 15


-- ============================================================
-- 3. STUDENTS (46 new -> rows 22-67, user_ids 48-93)
--    Distribution across departments (existing counts in parentheses):
--      CS  (1): +8  (existing 6)  -> 14 total
--      AI  (2): +6  (existing 4)  -> 10 total
--      IS  (3): +6  (existing 2)  -> 8  total
--      NET (4): +6  (existing 2)  -> 8  total
--      SE  (5): +6  (existing 2)  -> 8  total  (weak dept, low GPAs)
--      SEC (6): +6  (existing 3)  -> 9  total  (weak dept, low GPAs)
--      DS  (7): +4  (existing 2)  -> 6  total
--      HCI (8): +4  (existing 0)  -> 4  total  (brand-new cohort)
--    Total new = 46, grand total students = 67
-- ============================================================
INSERT INTO users (name, email, hashed_password, role) VALUES
-- CS (dept 1): +8  -> user_ids 48-55
('Yara Saeed',      'yara.saeed@student.eduguard.edu',     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 48
('Mostafa Adly',    'mostafa.adly@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 49
('Nour Hassan',     'nour.hassan@student.eduguard.edu',    '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 50
('Khaled Omar',     'khaled.omar@student.eduguard.edu',    '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 51
('Dina Fawzy',      'dina.fawzy@student.eduguard.edu',     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 52
('Ahmed Sherif',    'ahmed.sherif@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 53
('Salma Naguib',    'salma.naguib@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 54
('Tamer Younes',    'tamer.younes@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 55
-- AI (dept 2): +6 -> user_ids 56-61
('Rana Mahmoud',    'rana.mahmoud@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 56
('Sherif Galal',    'sherif.galal@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 57
('Hana Zaher',      'hana.zaher@student.eduguard.edu',     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 58
('Omar Rashed',     'omar.rashed@student.eduguard.edu',    '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 59
('Nada Ibrahim',    'nada.ibrahim@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 60
('Karim Nabil',     'karim.nabil@student.eduguard.edu',    '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 61
-- IS (dept 3): +6 -> user_ids 62-67
('Mai Adel',        'mai.adel@student.eduguard.edu',       '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 62
('Hossam Tarek',    'hossam.tarek@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 63
('Reem Sabry',      'reem.sabry@student.eduguard.edu',     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 64
('Bassem Aly',      'bassem.aly@student.eduguard.edu',     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 65
('Farida Magdy',    'farida.magdy@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 66
('Amr Lotfy',       'amr.lotfy@student.eduguard.edu',      '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 67
-- NET (dept 4): +6 -> user_ids 68-73
('Marwa Sami',      'marwa.sami@student.eduguard.edu',     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 68
('Eslam Fouad',     'eslam.fouad@student.eduguard.edu',    '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 69
('Habiba Anwar',    'habiba.anwar@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 70
('Mohamed Helmy',   'mohamed.helmy@student.eduguard.edu',  '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 71
('Sara Yousry',     'sara.yousry@student.eduguard.edu',    '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 72
('Adham Reda',      'adham.reda@student.eduguard.edu',     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 73
-- SE (dept 5, weak): +6 -> user_ids 74-79
('Ziad Maher',      'ziad.maher@student.eduguard.edu',     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 74
('Yomna Shawky',    'yomna.shawky@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 75
('Mahmoud Essam',   'mahmoud.essam@student.eduguard.edu',  '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 76
('Aya Refaat',      'aya.refaat@student.eduguard.edu',     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 77
('Hazem Gaber',     'hazem.gaber@student.eduguard.edu',    '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 78
('Mariam Younan',   'mariam.younan@student.eduguard.edu',  '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 79
-- SEC (dept 6, weak): +6 -> user_ids 80-85
('Seif Eldin',      'seif.eldin@student.eduguard.edu',     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 80
('Lobna Kassem',    'lobna.kassem@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 81
('Wael Saad',       'wael.saad@student.eduguard.edu',      '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 82
('Dalia Roshdy',    'dalia.roshdy@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 83
('Fady Mina',       'fady.mina@student.eduguard.edu',      '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 84
('Nour Eldeen',     'nour.eldeen@student.eduguard.edu',    '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 85
-- DS (dept 7): +4 -> user_ids 86-89
('Heba Nassar',     'heba.nassar@student.eduguard.edu',    '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 86
('Yousef Magdy',    'yousef.magdy@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 87
('Shaza Hamed',     'shaza.hamed@student.eduguard.edu',    '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 88
('Ramy Fekry',      'ramy.fekry@student.eduguard.edu',     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 89
-- HCI (dept 8, new cohort): +4 -> user_ids 90-93
('Jana Wahba',      'jana.wahba@student.eduguard.edu',     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 90
('Andrew Samir',    'andrew.samir@student.eduguard.edu',   '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 91
('Malak Ehab',      'malak.ehab@student.eduguard.edu',     '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'), -- 92
('Tarek Anwar',     'tarek.anwar@student.eduguard.edu',    '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student'); -- 93


-- Student role records (gpa values seed the trigger-maintained gpa field;
-- the trigger will recompute gpa once enrollments/grades below are inserted,
-- so these starting values intentionally roughly match the planned grades).
INSERT INTO students (user_id, student_number, department_id, major, year, gpa, enrollment_date, advisor_id, is_scholarship) VALUES
-- CS (dept 1): strong department -> rows 22-29
(48, 'STU-2024-022', 1, 'Computer Science', 1, 3.65, '2024-09-01', 1, FALSE),  -- 22
(49, 'STU-2023-023', 1, 'Computer Science', 2, 3.40, '2023-09-01', 1, FALSE),  -- 23
(50, 'STU-2022-024', 1, 'Computer Science', 3, 3.75, '2022-09-01', 1, TRUE),   -- 24
(51, 'STU-2024-025', 1, 'Computer Science', 1, 2.85, '2024-09-01', 1, FALSE),  -- 25
(52, 'STU-2023-026', 1, 'Computer Science', 2, 3.55, '2023-09-01', 1, FALSE),  -- 26
(53, 'STU-2021-027', 1, 'Computer Science', 4, 3.30, '2021-09-01', 1, FALSE),  -- 27
(54, 'STU-2024-028', 1, 'Computer Science', 1, 2.40, '2024-09-01', 1, FALSE),  -- 28 (declining)
(55, 'STU-2022-029', 1, 'Computer Science', 3, 3.10, '2022-09-01', 1, FALSE),  -- 29
-- AI (dept 2): strong department -> rows 30-35
(56, 'STU-2023-030', 2, 'Artificial Intelligence', 2, 3.70, '2023-09-01', 1, TRUE),  -- 30
(57, 'STU-2024-031', 2, 'Artificial Intelligence', 1, 3.20, '2024-09-01', 1, FALSE), -- 31
(58, 'STU-2022-032', 2, 'Artificial Intelligence', 3, 3.45, '2022-09-01', 1, FALSE), -- 32
(59, 'STU-2023-033', 2, 'Artificial Intelligence', 2, 2.60, '2023-09-01', 1, FALSE), -- 33
(60, 'STU-2024-034', 2, 'Artificial Intelligence', 1, 3.05, '2024-09-01', 1, FALSE), -- 34
(61, 'STU-2021-035', 2, 'Artificial Intelligence', 4, 3.55, '2021-09-01', 1, FALSE), -- 35
-- IS (dept 3): mixed -> rows 36-41
(62, 'STU-2023-036', 3, 'Information Systems', 2, 3.15, '2023-09-01', 2, FALSE), -- 36
(63, 'STU-2024-037', 3, 'Information Systems', 1, 2.75, '2024-09-01', 2, FALSE), -- 37
(64, 'STU-2022-038', 3, 'Information Systems', 3, 3.30, '2022-09-01', 2, FALSE), -- 38
(65, 'STU-2023-039', 3, 'Information Systems', 2, 2.20, '2023-09-01', 2, FALSE), -- 39 (at risk)
(66, 'STU-2021-040', 3, 'Information Systems', 4, 3.05, '2021-09-01', 2, FALSE), -- 40
(67, 'STU-2024-041', 3, 'Information Systems', 1, 2.90, '2024-09-01', 2, FALSE), -- 41
-- NET (dept 4): mixed -> rows 42-47
(68, 'STU-2023-042', 4, 'Computer Networks', 2, 2.95, '2023-09-01', 2, FALSE), -- 42
(69, 'STU-2022-043', 4, 'Computer Networks', 3, 3.20, '2022-09-01', 2, FALSE), -- 43
(70, 'STU-2024-044', 4, 'Computer Networks', 1, 2.55, '2024-09-01', 2, FALSE), -- 44
(71, 'STU-2023-045', 4, 'Computer Networks', 2, 1.95, '2023-09-01', 2, FALSE), -- 45 (at risk)
(72, 'STU-2021-046', 4, 'Computer Networks', 4, 3.10, '2021-09-01', 2, FALSE), -- 46
(73, 'STU-2024-047', 4, 'Computer Networks', 1, 2.70, '2024-09-01', 2, FALSE), -- 47
-- SE (dept 5): WEAK department -> rows 48-53
(74, 'STU-2023-048', 5, 'Software Engineering', 2, 1.85, '2023-09-01', 2, FALSE), -- 48 critical
(75, 'STU-2024-049', 5, 'Software Engineering', 1, 2.30, '2024-09-01', 2, FALSE), -- 49
(76, 'STU-2022-050', 5, 'Software Engineering', 3, 1.65, '2022-09-01', 2, FALSE), -- 50 critical
(77, 'STU-2023-051', 5, 'Software Engineering', 2, 2.55, '2023-09-01', 2, FALSE), -- 51
(78, 'STU-2021-052', 5, 'Software Engineering', 4, 2.05, '2021-09-01', 2, FALSE), -- 52
(79, 'STU-2024-053', 5, 'Software Engineering', 1, 2.85, '2024-09-01', 2, FALSE), -- 53 (one strong outlier)
-- SEC (dept 6): WEAK department -> rows 54-59
(80, 'STU-2023-054', 6, 'Cybersecurity', 2, 2.10, '2023-09-01', 2, FALSE), -- 54
(81, 'STU-2024-055', 6, 'Cybersecurity', 1, 1.75, '2024-09-01', 2, FALSE), -- 55 critical
(82, 'STU-2022-056', 6, 'Cybersecurity', 3, 2.45, '2022-09-01', 2, FALSE), -- 56
(83, 'STU-2023-057', 6, 'Cybersecurity', 2, 3.00, '2023-09-01', 2, FALSE), -- 57 (strong outlier)
(84, 'STU-2021-058', 6, 'Cybersecurity', 4, 1.90, '2021-09-01', 2, FALSE), -- 58
(85, 'STU-2024-059', 6, 'Cybersecurity', 1, 2.35, '2024-09-01', 2, FALSE), -- 59
-- DS (dept 7): strong -> rows 60-63
(86, 'STU-2023-060', 7, 'Data Science', 2, 3.60, '2023-09-01', 1, TRUE),  -- 60
(87, 'STU-2024-061', 7, 'Data Science', 1, 3.25, '2024-09-01', 1, FALSE), -- 61
(88, 'STU-2022-062', 7, 'Data Science', 3, 2.75, '2022-09-01', 1, FALSE), -- 62
(89, 'STU-2021-063', 7, 'Data Science', 4, 3.45, '2021-09-01', 1, FALSE), -- 63
-- HCI (dept 8): new cohort, mixed early results -> rows 64-67
(90, 'STU-2025-064', 8, 'Human-Computer Interaction', 1, 2.90, '2025-09-01', 1, FALSE), -- 64
(91, 'STU-2025-065', 8, 'Human-Computer Interaction', 1, 3.35, '2025-09-01', 1, FALSE), -- 65
(92, 'STU-2025-066', 8, 'Human-Computer Interaction', 1, 2.20, '2025-09-01', 1, FALSE), -- 66
(93, 'STU-2025-067', 8, 'Human-Computer Interaction', 1, 1.80, '2025-09-01', 1, FALSE); -- 67 critical


-- ============================================================
-- 4. COURSES (15 new -> ids 16-30)
-- ============================================================
INSERT INTO courses (code, name, description, credits, semester, year, professor_id, department_id, max_students) VALUES
-- Prof 8 (Youssef Hamdy) — CS, strong
('CS302', 'Operating Systems',        'Processes, threads, memory management, scheduling', 3, 'Fall', 2025, 8, 1, 45),   -- 16
('CS401', 'Distributed Systems',      'Consensus, replication, distributed storage',        3, 'Fall', 2025, 8, 1, 35),  -- 17
-- Prof 9 (Mariam Adel) — AI, strong
('AI302', 'Natural Language Processing','Text processing, embeddings, transformers',        3, 'Fall', 2025, 9, 2, 35),  -- 18
('AI201', 'Intro to AI',              'Search, knowledge representation, intelligent agents',3, 'Spring', 2025, 9, 2, 50), -- 19
-- Prof 10 (Tarek Mansour) — IS, mixed
('IS302', 'Enterprise Resource Planning','ERP systems, SAP fundamentals, process integration',3, 'Fall', 2025, 10, 3, 40), -- 20
('IS101', 'Intro to Information Systems','Foundations of IS, systems analysis',              3, 'Spring', 2025, 10, 3, 55), -- 21
-- Prof 11 (Heba Soliman) — Networks, mixed
('NET201','Wireless Networks',        'WiFi, cellular networks, mobile communications',     3, 'Fall', 2025, 11, 4, 40),  -- 22
('NET101','Networking Fundamentals',  'OSI model, IP addressing, basic protocols',           3, 'Spring', 2025, 11, 4, 55), -- 23
-- Prof 5 (Michael Wong, existing) — SE additional course, weak dept
('SE201', 'Software Testing',         'Unit testing, integration testing, QA methodologies',3, 'Fall', 2025, 5, 5, 40),  -- 24
-- Prof 12 (Ahmed Zaki) — SE, weak dept (high fail rate course)
('SE401', 'Requirements Engineering', 'Eliciting, analyzing and validating software requirements', 3, 'Fall', 2025, 12, 5, 35), -- 25
('SE302', 'Software Project Management','Agile project planning, estimation, risk management', 3, 'Fall', 2025, 12, 5, 35), -- 26
-- Prof 13 (Salma Tawfik) — Cybersecurity, weak dept (high fail rate course)
('SEC401','Digital Forensics',        'Evidence acquisition, malware analysis, incident response', 3, 'Fall', 2025, 13, 6, 30), -- 27
('SEC101','Intro to Cybersecurity',   'Security fundamentals, threat modeling, basic cryptography', 3, 'Spring', 2025, 13, 6, 50), -- 28
-- Prof 14 (Karim Fathy) — Data Science, strong
('DS201', 'Data Visualization',       'Exploratory data analysis and visualization techniques', 3, 'Fall', 2025, 14, 7, 40), -- 29
-- Prof 15 (Yasmin Roushdy) — HCI, new department
('HCI101','Intro to HCI & UX Design', 'User-centered design, usability testing, prototyping', 3, 'Fall', 2025, 15, 8, 35); -- 30


-- ============================================================
-- 5. ENROLLMENTS  — grades drive GPA (via trigger), pass/fail rate,
--    and the risk engine's "grades_impact" narrative.
--    New student row IDs: 22-67 (see mapping above).
-- ============================================================

-- ── PROF 8 (Youssef Hamdy) — CS302(16), CS401(17) — strong, ~85% pass
INSERT INTO enrollments (student_id, course_id, status, grade) VALUES
(22, 16, 'active', 88.0),  -- Yara - pass
(23, 16, 'active', 79.0),  -- Mostafa - pass
(24, 16, 'active', 94.0),  -- Nour - pass
(25, 16, 'active', 58.0),  -- Khaled - fail
(26, 16, 'active', 85.0),  -- Dina - pass
(22, 17, 'active', 91.0),  -- Yara - pass
(24, 17, 'active', 89.0),  -- Nour - pass
(27, 17, 'active', 72.0),  -- Ahmed - pass
(28, 17, 'active', 51.0);  -- Salma(28) - fail

-- ── PROF 9 (Mariam Adel) — AI302(18), AI201(19) — strong, ~90% pass
INSERT INTO enrollments (student_id, course_id, status, grade) VALUES
(30, 18, 'active', 92.0),  -- Rana - pass
(31, 18, 'active', 84.0),  -- Sherif - pass
(32, 18, 'active', 88.0),  -- Hana - pass
(35, 18, 'active', 95.0),  -- Karim Nabil - pass
(30, 19, 'active', 90.0),  -- Rana - pass
(33, 19, 'active', 63.0),  -- Omar Rashed - pass
(34, 19, 'active', 75.0),  -- Nada - pass
(35, 19, 'active', 79.0);  -- Karim Nabil - pass

-- ── PROF 10 (Tarek Mansour) — IS302(20), IS101(21) — mixed, ~70% pass
INSERT INTO enrollments (student_id, course_id, status, grade) VALUES
(36, 20, 'active', 81.0),  -- Mai - pass
(37, 20, 'active', 56.0),  -- Hossam - fail
(38, 20, 'active', 88.0),  -- Reem - pass
(39, 20, 'active', 49.0),  -- Bassem(39) - fail
(36, 21, 'active', 85.0),  -- Mai - pass
(40, 21, 'active', 73.0),  -- Farida - pass
(41, 21, 'active', 68.0),  -- Amr - pass
(39, 21, 'active', 52.0);  -- Bassem(39) - fail

-- ── PROF 11 (Heba Soliman) — NET201(22), NET101(23) — mixed, ~70% pass
INSERT INTO enrollments (student_id, course_id, status, grade) VALUES
(42, 22, 'active', 77.0),  -- Marwa - pass
(43, 22, 'active', 84.0),  -- Eslam - pass
(44, 22, 'active', 59.0),  -- Habiba - fail
(45, 22, 'active', 41.0),  -- Mohamed(45) - fail
(42, 23, 'active', 82.0),  -- Marwa - pass
(46, 23, 'active', 90.0),  -- Sara - pass
(47, 23, 'active', 71.0),  -- Adham - pass
(45, 23, 'active', 47.0);  -- Mohamed(45) - fail

-- ── PROF 5 (Michael Wong, existing) — SE201(24) — weak dept continues
INSERT INTO enrollments (student_id, course_id, status, grade) VALUES
(48, 24, 'active', 38.0),  -- Ziad - fail
(49, 24, 'active', 55.0),  -- Yomna - fail
(50, 24, 'active', 33.0),  -- Mahmoud(50) - fail
(53, 24, 'active', 81.0);  -- Mariam Younan - pass

-- ── PROF 12 (Ahmed Zaki) — SE401(25), SE302(26) — weak dept, high fail rate
INSERT INTO enrollments (student_id, course_id, status, grade) VALUES
(48, 25, 'active', 35.0),  -- Ziad - fail
(50, 25, 'active', 29.0),  -- Mahmoud(50) - fail
(51, 25, 'active', 58.0),  -- Aya - fail
(52, 25, 'active', 44.0),  -- Hazem - fail
(53, 25, 'active', 67.0),  -- Mariam Younan - pass
(48, 26, 'active', 41.0),  -- Ziad - fail
(49, 26, 'active', 61.0),  -- Yomna - pass
(51, 26, 'active', 39.0),  -- Aya - fail
(52, 26, 'active', 53.0);  -- Hazem - fail

-- ── PROF 13 (Salma Tawfik) — SEC401(27), SEC101(28) — weak dept, high fail rate
INSERT INTO enrollments (student_id, course_id, status, grade) VALUES
(54, 27, 'active', 45.0),  -- (54) - fail
(55, 27, 'active', 31.0),  -- (55) - fail
(56, 27, 'active', 62.0),  -- (56) - pass
(58, 27, 'active', 28.0),  -- (58) - fail
(54, 28, 'active', 58.0),  -- (54) - fail
(57, 28, 'active', 86.0),  -- (57) - pass
(58, 28, 'active', 49.0),  -- (58) - fail
(59, 28, 'active', 64.0);  -- (59) - pass

-- ── PROF 14 (Karim Fathy) — DS201(29) — strong dept
INSERT INTO enrollments (student_id, course_id, status, grade) VALUES
(60, 29, 'active', 93.0),  -- (60) - pass
(61, 29, 'active', 87.0),  -- (61) - pass
(62, 29, 'active', 71.0),  -- (62) - pass
(63, 29, 'active', 95.0);  -- (63) - pass

-- ── PROF 15 (Yasmin Roushdy) — HCI101(30) — new dept, mixed early results
INSERT INTO enrollments (student_id, course_id, status, grade) VALUES
(64, 30, 'active', 82.0),  -- (64) - pass
(65, 30, 'active', 91.0),  -- (65) - pass
(66, 30, 'active', 55.0),  -- (66) - fail
(67, 30, 'active', 39.0);  -- (67) - fail


-- ============================================================
-- 6. ATTENDANCE (last 30 days) — varied to support realistic
--    department-level attendance rates and to feed the risk engine.
-- ============================================================
INSERT INTO attendances (student_id, course_id, date, status) VALUES
-- CS strong students — high attendance
(22, 16, CURRENT_DATE - 1, 'present'), (22, 16, CURRENT_DATE - 3, 'present'),
(22, 17, CURRENT_DATE - 2, 'present'), (22, 17, CURRENT_DATE - 5, 'present'),
(24, 16, CURRENT_DATE - 1, 'present'), (24, 16, CURRENT_DATE - 3, 'present'),
(24, 17, CURRENT_DATE - 2, 'present'), (24, 17, CURRENT_DATE - 5, 'late'),
-- CS25 (Khaled, failing CS302) — poor attendance
(25, 16, CURRENT_DATE - 1, 'absent'), (25, 16, CURRENT_DATE - 3, 'absent'),
(25, 16, CURRENT_DATE - 5, 'present'), (25, 16, CURRENT_DATE - 8, 'absent'),
-- CS28 (Salma Naguib, declining) — poor attendance
(28, 17, CURRENT_DATE - 2, 'absent'), (28, 17, CURRENT_DATE - 4, 'absent'),
(28, 17, CURRENT_DATE - 6, 'late'),

-- AI strong students — high attendance
(30, 18, CURRENT_DATE - 1, 'present'), (30, 18, CURRENT_DATE - 3, 'present'),
(30, 19, CURRENT_DATE - 2, 'present'), (30, 19, CURRENT_DATE - 5, 'present'),
(35, 18, CURRENT_DATE - 1, 'present'), (35, 19, CURRENT_DATE - 2, 'present'),
-- AI33 (Omar Rashed) — moderate
(33, 19, CURRENT_DATE - 2, 'present'), (33, 19, CURRENT_DATE - 5, 'late'),

-- IS mixed
(36, 20, CURRENT_DATE - 1, 'present'), (36, 20, CURRENT_DATE - 3, 'present'),
(36, 21, CURRENT_DATE - 2, 'present'), (36, 21, CURRENT_DATE - 4, 'present'),
-- IS37 (Hossam, failing) — poor attendance
(37, 20, CURRENT_DATE - 1, 'absent'), (37, 20, CURRENT_DATE - 3, 'absent'),
(37, 20, CURRENT_DATE - 5, 'absent'),
-- IS39 (Bassem, at-risk) — very poor attendance
(39, 20, CURRENT_DATE - 1, 'absent'), (39, 20, CURRENT_DATE - 3, 'absent'),
(39, 21, CURRENT_DATE - 2, 'absent'), (39, 21, CURRENT_DATE - 4, 'absent'),

-- NET mixed
(42, 22, CURRENT_DATE - 1, 'present'), (42, 22, CURRENT_DATE - 3, 'present'),
(42, 23, CURRENT_DATE - 2, 'present'), (42, 23, CURRENT_DATE - 4, 'present'),
-- NET45 (Mohamed Helmy, at-risk) — very poor attendance
(45, 22, CURRENT_DATE - 1, 'absent'), (45, 22, CURRENT_DATE - 3, 'absent'),
(45, 22, CURRENT_DATE - 5, 'absent'), (45, 23, CURRENT_DATE - 2, 'absent'),
(45, 23, CURRENT_DATE - 4, 'absent'),

-- SE weak department — generally poor attendance
(48, 24, CURRENT_DATE - 1, 'absent'), (48, 24, CURRENT_DATE - 3, 'absent'),
(48, 25, CURRENT_DATE - 2, 'absent'), (48, 25, CURRENT_DATE - 5, 'absent'),
(48, 26, CURRENT_DATE - 2, 'absent'), (48, 26, CURRENT_DATE - 4, 'late'),
(50, 24, CURRENT_DATE - 1, 'absent'), (50, 24, CURRENT_DATE - 3, 'absent'),
(50, 25, CURRENT_DATE - 2, 'absent'), (50, 25, CURRENT_DATE - 4, 'absent'),
(53, 24, CURRENT_DATE - 1, 'present'), (53, 25, CURRENT_DATE - 2, 'present'),
(53, 26, CURRENT_DATE - 3, 'present'),

-- SEC weak department — generally poor attendance, a couple of strong outliers
(54, 27, CURRENT_DATE - 1, 'absent'), (54, 27, CURRENT_DATE - 3, 'absent'),
(54, 28, CURRENT_DATE - 2, 'absent'), (54, 28, CURRENT_DATE - 4, 'late'),
(55, 27, CURRENT_DATE - 1, 'absent'), (55, 27, CURRENT_DATE - 3, 'absent'),
(55, 27, CURRENT_DATE - 5, 'absent'),
(58, 27, CURRENT_DATE - 1, 'absent'), (58, 27, CURRENT_DATE - 3, 'absent'),
(58, 28, CURRENT_DATE - 2, 'absent'), (58, 28, CURRENT_DATE - 4, 'absent'),
(57, 28, CURRENT_DATE - 1, 'present'), (57, 28, CURRENT_DATE - 3, 'present'),

-- DS strong department — high attendance
(60, 29, CURRENT_DATE - 1, 'present'), (60, 29, CURRENT_DATE - 3, 'present'),
(61, 29, CURRENT_DATE - 1, 'present'), (61, 29, CURRENT_DATE - 4, 'present'),
(63, 29, CURRENT_DATE - 1, 'present'), (63, 29, CURRENT_DATE - 4, 'present'),

-- HCI new cohort — mixed
(64, 30, CURRENT_DATE - 1, 'present'), (64, 30, CURRENT_DATE - 3, 'present'),
(65, 30, CURRENT_DATE - 1, 'present'), (65, 30, CURRENT_DATE - 3, 'present'),
(66, 30, CURRENT_DATE - 1, 'late'),    (66, 30, CURRENT_DATE - 3, 'absent'),
(67, 30, CURRENT_DATE - 1, 'absent'),  (67, 30, CURRENT_DATE - 3, 'absent'),
(67, 30, CURRENT_DATE - 5, 'absent');


-- ============================================================
-- 7. RISK ASSESSMENTS — one per new student, consistent with
--    GPA, attendance, and grades above.
-- ============================================================
INSERT INTO risk_assessments (
    student_id, risk_level, probability,
    grades_impact, attendance_impact, activity_impact,
    dropout_probability, graduation_delay_likelihood, scholarship_eligibility,
    trend, explanation, recommendations
) VALUES
-- CS (rows 22-29) — mostly Normal/Low, one High (28)
(22, 'Normal', 12.0, 10.0, 8.0,  10.0, 5.0,  8.0,  92.0, 'stable',    'Excellent performance across CS302 and CS401.', '["Maintain pace","Consider research track"]'),
(23, 'Normal', 18.0, 15.0, 12.0, 12.0, 8.0,  10.0, 85.0, 'stable',    'Solid performer, consistent grades.', '["Maintain current performance"]'),
(24, 'Normal', 8.0,  6.0,  5.0,  6.0,  3.0,  5.0,  96.0, 'improving', 'Top of cohort, scholarship student.', '["Consider advanced electives"]'),
(25, 'High',  70.0, 68.0, 62.0, 48.0, 55.0, 64.0, 22.0, 'declining', 'Failing CS302, attendance below 60%.', '["Schedule tutoring","Advisor meeting"]'),
(26, 'Low',   28.0, 22.0, 18.0, 20.0, 12.0, 16.0, 74.0, 'stable',    'Performing adequately overall.', '["Attend office hours"]'),
(27, 'Normal',20.0, 16.0, 14.0, 14.0, 9.0,  12.0, 82.0, 'stable',    'Steady senior-year performance.', '["Plan capstone project"]'),
(28, 'High',  74.0, 70.0, 66.0, 52.0, 58.0, 66.0, 18.0, 'sudden_drop','GPA dropped to 2.40, failed CS401, poor attendance.', '["Immediate advisor meeting","Attendance monitoring"]'),
(29, 'Low',   32.0, 26.0, 22.0, 24.0, 14.0, 18.0, 68.0, 'stable',    'Average performance with room to improve.', '["Join study group"]'),

-- AI (rows 30-35) — mostly Normal/Low
(30, 'Normal', 10.0, 8.0,  6.0,  8.0,  4.0,  6.0,  94.0, 'improving', 'Top performer in AI department.', '["Consider research opportunities"]'),
(31, 'Low',    26.0, 22.0, 18.0, 20.0, 12.0, 16.0, 76.0, 'stable',    'Good performance, first-year student.', '["Maintain pace"]'),
(32, 'Normal', 16.0, 12.0, 10.0, 12.0, 7.0,  10.0, 86.0, 'stable',    'Consistent above-average grades.', '["Maintain current performance"]'),
(33, 'Low',    36.0, 30.0, 26.0, 28.0, 16.0, 22.0, 64.0, 'stable',    'Moderate risk, GPA 2.60.', '["Attend tutoring sessions"]'),
(34, 'Normal', 22.0, 18.0, 14.0, 16.0, 9.0,  12.0, 80.0, 'improving', 'First-year student progressing well.', '["Maintain pace"]'),
(35, 'Normal', 14.0, 10.0, 8.0,  10.0, 5.0,  8.0,  90.0, 'stable',    'Senior-year student with strong record.', '["Plan graduation track"]'),

-- IS (rows 36-41) — mixed, one High (39)
(36, 'Normal', 18.0, 14.0, 12.0, 14.0, 8.0,  12.0, 84.0, 'stable',    'Consistent grades and attendance.', '["Maintain current performance"]'),
(37, 'High',   68.0, 64.0, 58.0, 46.0, 52.0, 60.0, 24.0, 'declining', 'Failed IS302, attendance below 60%.', '["Schedule tutoring","Advisor meeting"]'),
(38, 'Normal', 16.0, 12.0, 10.0, 12.0, 6.0,  10.0, 87.0, 'stable',    'Strong performer across IS courses.', '["Consider data analytics electives"]'),
(39, 'Critical',88.0, 82.0, 80.0, 58.0, 80.0, 86.0, 8.0,  'sudden_drop','Failed both IS courses, GPA 2.20, attendance under 50%.', '["Emergency advisor meeting","Counseling services","Reduce course load"]'),
(40, 'Low',    30.0, 24.0, 20.0, 22.0, 13.0, 18.0, 70.0, 'stable',    'Average senior-year performance.', '["Attend review sessions"]'),
(41, 'Low',    34.0, 28.0, 24.0, 26.0, 15.0, 20.0, 66.0, 'stable',    'First-year student, moderate risk.', '["Join study group"]'),

-- NET (rows 42-47) — mixed, one Critical (45)
(42, 'Normal', 18.0, 14.0, 12.0, 14.0, 8.0,  12.0, 84.0, 'stable',    'Good performance in NET courses.', '["Maintain pace"]'),
(43, 'Low',    28.0, 22.0, 18.0, 20.0, 12.0, 16.0, 74.0, 'stable',    'Senior-year, steady performance.', '["Maintain current performance"]'),
(44, 'Low',    38.0, 32.0, 28.0, 30.0, 17.0, 24.0, 62.0, 'declining', 'GPA 2.55, needs improvement.', '["Attend tutoring sessions"]'),
(45, 'Critical',92.0, 84.0, 86.0, 60.0, 84.0, 90.0, 4.0,  'sudden_drop','Failed both NET courses, attendance near 0%, GPA 1.95.', '["Emergency advisor meeting","Counseling services","Attendance contract"]'),
(46, 'Normal', 14.0, 10.0, 8.0,  10.0, 5.0,  8.0,  90.0, 'stable',    'Strong senior-year performer.', '["Plan graduation track"]'),
(47, 'Low',    32.0, 26.0, 22.0, 24.0, 14.0, 18.0, 68.0, 'stable',    'Moderate risk, first-year student.', '["Join study group"]'),

-- SE (rows 48-53) — WEAK department: two Critical, three High, one Normal
(48, 'Critical',90.0, 88.0, 82.0, 60.0, 82.0, 88.0, 5.0,  'sudden_drop','Failing all enrolled SE courses, GPA 1.85, very low attendance.', '["Emergency advisor meeting","Counseling services","Review course load"]'),
(49, 'High',   72.0, 66.0, 60.0, 50.0, 56.0, 64.0, 20.0, 'declining', 'Failed SE201, GPA 2.30, attendance gaps.', '["Schedule tutoring","Advisor check-in"]'),
(50, 'Critical',94.0, 90.0, 84.0, 62.0, 86.0, 91.0, 3.0,  'sudden_drop','Failing all SE courses, GPA 1.65, attendance near 0%.', '["Emergency advisor meeting","Counseling services","Reduce course load"]'),
(51, 'High',   70.0, 64.0, 56.0, 48.0, 54.0, 62.0, 22.0, 'declining', 'Failed SE401 and SE302, GPA 2.55.', '["Tutoring for SE courses","Advisor meeting"]'),
(52, 'High',   68.0, 60.0, 54.0, 46.0, 52.0, 60.0, 24.0, 'declining', 'Failed SE401 and SE302, GPA 2.05.', '["Tutoring for SE courses","Advisor meeting"]'),
(53, 'Low',    34.0, 26.0, 22.0, 24.0, 14.0, 18.0, 66.0, 'improving', 'Outperforming peers in SE department, passing all courses.', '["Maintain pace","Consider mentoring peers"]'),

-- SEC (rows 54-59) — WEAK department: two Critical, two High, two Low/Normal
(54, 'High',   72.0, 64.0, 60.0, 50.0, 56.0, 64.0, 18.0, 'declining', 'Failed both SEC courses, GPA 2.10.', '["Tutoring for SEC401","Advisor meeting"]'),
(55, 'Critical',91.0, 86.0, 82.0, 60.0, 84.0, 89.0, 4.0,  'sudden_drop','Failed SEC401, GPA 1.75, attendance near 0%.', '["Emergency advisor meeting","Counseling services","Attendance contract"]'),
(56, 'Low',    30.0, 24.0, 20.0, 22.0, 13.0, 18.0, 70.0, 'stable',    'Passing SEC401, GPA 2.45.', '["Attend review sessions"]'),
(57, 'Normal', 16.0, 12.0, 10.0, 12.0, 6.0,  10.0, 88.0, 'improving', 'Top performer in SEC department, GPA 3.00.', '["Consider security certifications"]'),
(58, 'Critical',89.0, 84.0, 80.0, 58.0, 80.0, 86.0, 6.0,  'sudden_drop','Failed both SEC courses, GPA 1.90, attendance below 50%.', '["Emergency advisor meeting","Counseling services","Reduce course load"]'),
(59, 'Low',    34.0, 26.0, 22.0, 24.0, 14.0, 18.0, 66.0, 'stable',    'Passing SEC101, GPA 2.35.', '["Attend tutoring"]'),

-- DS (rows 60-63) — strong department, all Normal/Low
(60, 'Normal', 8.0,  6.0,  5.0,  6.0,  3.0,  5.0,  96.0, 'improving', 'Top of class, scholarship student.', '["Consider research opportunities"]'),
(61, 'Normal', 14.0, 10.0, 8.0,  10.0, 5.0,  8.0,  90.0, 'stable',    'Strong performer in DS201.', '["Maintain pace"]'),
(62, 'Low',    28.0, 22.0, 18.0, 20.0, 12.0, 16.0, 74.0, 'stable',    'Adequate performance, GPA 2.75.', '["Attend office hours"]'),
(63, 'Normal', 10.0, 8.0,  6.0,  8.0,  4.0,  6.0,  94.0, 'stable',    'Excellent senior-year performance.', '["Plan graduation track"]'),

-- HCI (rows 64-67) — new cohort, mixed: one High, one Critical
(64, 'Low',    32.0, 26.0, 22.0, 24.0, 14.0, 18.0, 68.0, 'stable',    'Passing HCI101, settling into new program.', '["Attend office hours"]'),
(65, 'Normal', 14.0, 10.0, 8.0,  10.0, 5.0,  8.0,  90.0, 'improving', 'Strong start in HCI program, GPA 3.35.', '["Maintain pace"]'),
(66, 'High',   70.0, 64.0, 58.0, 48.0, 54.0, 62.0, 20.0, 'declining', 'Failed HCI101, GPA 2.20, attendance gaps.', '["Tutoring for HCI101","Advisor meeting"]'),
(67, 'Critical',90.0, 86.0, 84.0, 60.0, 84.0, 89.0, 4.0,  'sudden_drop','Failed HCI101, GPA 1.80, attendance near 0% — new student struggling to adapt.', '["Emergency advisor meeting","Counseling services","Orientation support"]');


-- ============================================================
-- 8. INTERVENTION PLANS — 6 new plans (ids 5-10) targeting the
--    new Critical/High risk students.
-- ============================================================
INSERT INTO intervention_plans (student_id, advisor_id, title, description, status, priority, deadline) VALUES
(39, 2, 'Critical Intervention — Bassem Aly',   'Emergency academic recovery plan for failing IS courses and severe attendance issues.', 'active',  'high', NOW() + INTERVAL '14 days'),  -- 5
(45, 2, 'Critical Intervention — Mohamed Helmy','Emergency support for near-zero attendance and failed NET courses.',                    'active',  'high', NOW() + INTERVAL '14 days'),  -- 6
(48, 2, 'Academic Recovery Plan — Ziad Maher',  'Comprehensive support plan covering all failing SE courses.',                            'active',  'high', NOW() + INTERVAL '21 days'),  -- 7
(50, 2, 'Academic Recovery Plan — Mahmoud Essam','Comprehensive support plan covering all failing SE courses.',                           'pending', 'high', NOW() + INTERVAL '21 days'),  -- 8
(55, 2, 'Attendance & Academic Plan — Lobna Kassem','Address chronic absenteeism and failed SEC401.',                                     'active',  'high', NOW() + INTERVAL '21 days'),  -- 9
(67, 2, 'New Student Support — Tarek Anwar',    'Orientation and academic support plan for struggling first-term HCI student.',           'pending', 'medium', NOW() + INTERVAL '30 days'); -- 10

INSERT INTO intervention_actions (plan_id, description, completed, order_index) VALUES
(5, 'Emergency advisor meeting',         TRUE,  1),
(5, 'Reduce course load for next term',  FALSE, 2),
(5, 'Weekly attendance check-ins',       FALSE, 3),
(6, 'Emergency advisor meeting',         TRUE,  1),
(6, 'Connect with counseling services',  FALSE, 2),
(6, 'Attendance contract',               FALSE, 3),
(7, 'Schedule weekly tutoring for SE401/SE302', FALSE, 1),
(7, 'Meet with advisor bi-weekly',       FALSE, 2),
(8, 'Schedule weekly tutoring for SE401/SE302', FALSE, 1),
(8, 'Meet with advisor bi-weekly',       FALSE, 2),
(9, 'Attendance monitoring',             TRUE,  1),
(9, 'Tutoring for SEC401',               FALSE, 2),
(10,'Orientation follow-up session',     FALSE, 1),
(10,'Pair with academic mentor',         FALSE, 2);


-- ============================================================
-- 9. ACTIVITY LOGS — light activity for a handful of new students,
--    feeds activity_impact in the risk engine on subsequent runs.
-- ============================================================
INSERT INTO activity_logs (student_id, action, duration_minutes, resource_type, resource_id) VALUES
(22, 'course_view',   25, 'course', 16),
(24, 'quiz_attempt',  40, 'quiz',   1),
(30, 'course_view',   35, 'course', 18),
(60, 'course_view',   50, 'course', 29),
(48, 'login',          2, NULL,     NULL),
(67, 'login',          1, NULL,     NULL);


-- ============================================================
-- END — Administrator demo dataset expansion complete.
-- After running this file, the Administrator Dashboard should show:
--   - Total Students: 67
--   - Total Instructors (professors + TAs): 15 + 2 = 17
--   - Admin Staff Count: 7
--   - Total Courses: 30
--   - Departments: 8 (all populated, HCI now active)
--   - Risk Distribution: Normal/Low majority, several High, several Critical
--   - Top Failing Courses: SE401, SEC401, SE302, SEC101 stand out
--   - Active/Pending Interventions: 10 total plans (4 existing + 6 new)
-- ============================================================