-- ============================================================
-- EduGuard AI — Anti-Cheating Migration
-- Run AFTER existing schema.sql
-- ============================================================

-- ── 1. Security settings stored per quiz ─────────────────────────────────────
ALTER TABLE quizzes
  ADD COLUMN IF NOT EXISTS secure_mode            BOOLEAN   DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS require_fullscreen      BOOLEAN   DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS detect_focus_loss       BOOLEAN   DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS detect_tab_switch       BOOLEAN   DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS block_copy_paste        BOOLEAN   DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS block_right_click       BOOLEAN   DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS block_shortcuts         BOOLEAN   DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS detect_devtools         BOOLEAN   DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS max_violations          INTEGER   DEFAULT 3,
  ADD COLUMN IF NOT EXISTS auto_submit_on_limit    BOOLEAN   DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS warning_message         TEXT      DEFAULT NULL;

-- ── 2. Quiz security violation log ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS quiz_violations (
    id                SERIAL        PRIMARY KEY,
    quiz_id           INTEGER       NOT NULL REFERENCES quizzes(id)     ON DELETE CASCADE,
    student_id        INTEGER       NOT NULL REFERENCES students(id)     ON DELETE CASCADE,
    submission_id     INTEGER                REFERENCES quiz_submissions(id) ON DELETE SET NULL,
    violation_type    VARCHAR(60)   NOT NULL,   -- tab_switch | focus_loss | fullscreen_exit |
                                                --  copy | paste | right_click | shortcut |
                                                --  devtools | window_blur | auto_submitted
    severity          VARCHAR(20)   NOT NULL DEFAULT 'warning',  -- warning | critical
    violation_count   INTEGER       NOT NULL DEFAULT 1,          -- cumulative count at time of event
    metadata_json     TEXT,                                      -- browser info, key combos, etc.
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quiz_violations_quiz    ON quiz_violations(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_violations_student ON quiz_violations(student_id);
CREATE INDEX IF NOT EXISTS idx_quiz_violations_type    ON quiz_violations(violation_type);

-- ── 3. Quiz session tracking ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS quiz_sessions (
    id                SERIAL        PRIMARY KEY,
    quiz_id           INTEGER       NOT NULL REFERENCES quizzes(id)   ON DELETE CASCADE,
    student_id        INTEGER       NOT NULL REFERENCES students(id)  ON DELETE CASCADE,
    started_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    ended_at          TIMESTAMPTZ,
    violation_count   INTEGER       NOT NULL DEFAULT 0,
    fullscreen_exits  INTEGER       NOT NULL DEFAULT 0,
    focus_losses      INTEGER       NOT NULL DEFAULT 0,
    tab_switches      INTEGER       NOT NULL DEFAULT 0,
    copy_attempts     INTEGER       NOT NULL DEFAULT 0,
    paste_attempts    INTEGER       NOT NULL DEFAULT 0,
    right_clicks      INTEGER       NOT NULL DEFAULT 0,
    devtools_attempts INTEGER       NOT NULL DEFAULT 0,
    status            VARCHAR(30)   NOT NULL DEFAULT 'active',   -- active | submitted | auto_submitted | terminated
    final_reason      TEXT,
    browser_info      TEXT,
    ip_address        VARCHAR(45),
    UNIQUE(quiz_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_quiz_sessions_quiz    ON quiz_sessions(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_sessions_student ON quiz_sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_quiz_sessions_status  ON quiz_sessions(status);
