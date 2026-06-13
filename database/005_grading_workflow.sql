-- ============================================================
-- EduGuard AI — Grading Workflow Migration
-- 005_grading_workflow.sql
-- Adds: TA events, computed aggregates, grade versions, enhanced audit
-- ============================================================

-- ── Grade Lifecycle Enum ──────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE grade_stage AS ENUM ('draft','reviewed','final');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── TA Event Types ────────────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE ta_event_type AS ENUM ('attendance','quiz_score','practical_score');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── 1. TA Events (raw input, immutable after creation) ───────────────────────
CREATE TABLE IF NOT EXISTS ta_grade_events (
    id            SERIAL PRIMARY KEY,
    ta_user_id    INTEGER NOT NULL REFERENCES users(id),
    student_id    INTEGER NOT NULL REFERENCES students(id),
    course_id     INTEGER NOT NULL REFERENCES courses(id),
    event_type    ta_event_type NOT NULL,
    event_date    DATE NOT NULL DEFAULT CURRENT_DATE,
    -- Attendance fields
    attendance_status VARCHAR(20),          -- 'present' | 'absent'
    -- Quiz fields
    quiz_label    VARCHAR(100),             -- e.g. 'Quiz 1', 'Quiz 2'
    quiz_score    NUMERIC(5,2),
    quiz_max      NUMERIC(5,2),
    -- Practical fields
    practical_label VARCHAR(100),
    practical_score NUMERIC(5,2),
    practical_max   NUMERIC(5,2),
    -- Meta
    notes         TEXT,
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    -- Prevent exact duplicate events
    CONSTRAINT uq_ta_event UNIQUE (student_id, course_id, event_type, event_date, quiz_label, practical_label)
);

CREATE INDEX IF NOT EXISTS idx_ta_events_student  ON ta_grade_events(student_id, course_id);
CREATE INDEX IF NOT EXISTS idx_ta_events_created  ON ta_grade_events(created_at);

-- ── 2. Computed Aggregates (auto-updated by triggers / API) ──────────────────
CREATE TABLE IF NOT EXISTS student_grade_aggregates (
    id                   SERIAL PRIMARY KEY,
    student_id           INTEGER NOT NULL REFERENCES students(id),
    course_id            INTEGER NOT NULL REFERENCES courses(id),
    -- Attendance
    total_sessions       INTEGER DEFAULT 0,
    attended_sessions    INTEGER DEFAULT 0,
    attendance_rate      NUMERIC(5,2) DEFAULT 0,
    -- Quiz
    quiz_scores_json     JSONB DEFAULT '[]',   -- [{label, score, max}]
    quiz_avg             NUMERIC(5,2) DEFAULT 0,
    quiz_total           NUMERIC(5,2) DEFAULT 0,
    -- Practical
    practical_scores_json JSONB DEFAULT '[]',
    practical_score_total NUMERIC(5,2) DEFAULT 0,
    -- Computed weighted score (by formula from professor)
    weighted_score       NUMERIC(5,2) DEFAULT 0,
    last_computed_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT uq_aggregate UNIQUE (student_id, course_id)
);

-- ── 3. Grade Versions (lifecycle: draft → reviewed → final) ──────────────────
CREATE TABLE IF NOT EXISTS student_grade_versions (
    id                SERIAL PRIMARY KEY,
    student_id        INTEGER NOT NULL REFERENCES students(id),
    course_id         INTEGER NOT NULL REFERENCES courses(id),
    stage             grade_stage NOT NULL DEFAULT 'draft',
    version_number    INTEGER NOT NULL DEFAULT 1,
    -- Raw computed scores (from aggregates at snapshot time)
    attendance_rate   NUMERIC(5,2),
    quiz_avg          NUMERIC(5,2),
    practical_total   NUMERIC(5,2),
    weighted_score    NUMERIC(5,2),
    -- Professor layer
    bonus_marks       NUMERIC(5,2) DEFAULT 0,
    coursework_marks  NUMERIC(5,2) DEFAULT 0,
    professor_notes   TEXT,
    -- Final computed
    final_grade       NUMERIC(5,2),
    -- Approval chain
    submitted_by_ta   INTEGER REFERENCES users(id),
    reviewed_by_prof  INTEGER REFERENCES users(id),
    approved_by_admin INTEGER REFERENCES users(id),
    submitted_at      TIMESTAMP WITH TIME ZONE,
    reviewed_at       TIMESTAMP WITH TIME ZONE,
    approved_at       TIMESTAMP WITH TIME ZONE,
    -- Snapshot of aggregate data at this version
    snapshot_json     JSONB,
    created_at        TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_grade_versions_student ON student_grade_versions(student_id, course_id);
CREATE INDEX IF NOT EXISTS idx_grade_versions_stage   ON student_grade_versions(stage);

-- ── 4. Enhanced Audit Log (extends existing audit_logs) ──────────────────────
-- The existing audit_logs table is preserved. We add a grading-specific view.
CREATE OR REPLACE VIEW grading_audit_trail AS
SELECT
    al.id,
    al.timestamp,
    u.name        AS actor_name,
    u.role        AS actor_role,
    al.action,
    al.entity_type,
    al.entity_id,
    al.old_value,
    al.new_value,
    -- Attempt to parse student name from new_value JSON
    (al.new_value::jsonb ->> 'student_name') AS student_name
FROM audit_logs al
JOIN users u ON u.id = al.user_id
WHERE al.entity_type IN ('ta_grade_event','grade_version','grade_aggregate')
ORDER BY al.timestamp DESC;

-- ── 5. Grade Weights Config (per course, set by professor) ───────────────────
CREATE TABLE IF NOT EXISTS course_grade_weights (
    id                SERIAL PRIMARY KEY,
    course_id         INTEGER NOT NULL REFERENCES courses(id) UNIQUE,
    attendance_weight NUMERIC(4,2) DEFAULT 10.00,  -- % of total
    quiz_weight       NUMERIC(4,2) DEFAULT 30.00,
    practical_weight  NUMERIC(4,2) DEFAULT 40.00,
    coursework_weight NUMERIC(4,2) DEFAULT 20.00,
    max_quiz_score    NUMERIC(5,2) DEFAULT 100,
    max_practical     NUMERIC(5,2) DEFAULT 100,
    total_sessions    INTEGER DEFAULT 25,
    updated_by        INTEGER REFERENCES users(id),
    updated_at        TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default weights for existing courses
INSERT INTO course_grade_weights (course_id)
SELECT id FROM courses
ON CONFLICT (course_id) DO NOTHING;

-- ── Done ─────────────────────────────────────────────────────────────────────
COMMENT ON TABLE ta_grade_events         IS 'Immutable raw TA input events';
COMMENT ON TABLE student_grade_aggregates IS 'Auto-computed grade summaries per student/course';
COMMENT ON TABLE student_grade_versions  IS 'Versioned grade snapshots: draft→reviewed→final';
COMMENT ON TABLE course_grade_weights    IS 'Professor-configurable grade weight formula';
