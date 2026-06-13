"""SQLAlchemy ORM Models — EduGuard (Unified v3.0)
═══════════════════════════════════════════════════════════════════════════════
Merged from:
  • v1.1 — Assignment System (models.py)
  • v2.2 — Anti-Cheat System (models(1).py)

Features:
  1. values_callable on ALL Enum columns → reads/writes lowercase values
     ('admin','student'…) matching PostgreSQL storage.
  2. TA role in UserRole enum.
  3. __table_args__ with extend_existing=True on every model → survives
     uvicorn --reload double-import (prevents "Table already defined" crash).
  4. Enum type names are explicit and lowercase to match existing DB types.
  5. Assignment System — TA-created assignments with student submissions.
  6. Anti-Cheat System — QuizViolation & QuizSession with security columns.
  7. Full relationship graph — all back_populates wired correctly.

Models: 24 classes | Enums: 7 | Indexes: 6
═══════════════════════════════════════════════════════════════════════════════
"""

from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, Text,
    ForeignKey, Enum, Index, UniqueConstraint,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base
import enum


# ── Helper ────────────────────────────────────────────────────────────────────
def _vals(e):
    """Return enum member VALUES (lowercase strings) for SQLAlchemy Enum()."""
    return [m.value for m in e]


# ═══════════════════════════════════════════════════════════════════════════════
# ENUMS
# ═══════════════════════════════════════════════════════════════════════════════

class UserRole(str, enum.Enum):
    STUDENT   = "student"
    PROFESSOR = "professor"
    ADVISOR   = "advisor"
    ADMIN     = "admin"
    TA        = "ta"


class RiskLevel(str, enum.Enum):
    NORMAL   = "Normal"
    LOW      = "Low"
    HIGH     = "High"
    CRITICAL = "Critical"


class InterventionStatus(str, enum.Enum):
    PENDING   = "pending"
    ACTIVE    = "active"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class Priority(str, enum.Enum):
    LOW    = "low"
    MEDIUM = "medium"
    HIGH   = "high"


class NotificationType(str, enum.Enum):
    RISK_ALERT   = "risk_alert"
    INTERVENTION = "intervention"
    QUIZ         = "quiz"
    GRADE        = "grade"
    SYSTEM       = "system"
    ATTENDANCE   = "attendance"


class SubmissionStatus(str, enum.Enum):
    NOT_SUBMITTED = "not_submitted"
    SUBMITTED     = "submitted"
    LATE          = "late"
    REVIEWED      = "reviewed"


# ── Enum column factories (reuse exact DB type names) ─────────────────────────
def _role_col(**kw):
    return Column(Enum(UserRole, values_callable=_vals, name="user_role"), **kw)

def _risk_col(**kw):
    return Column(Enum(RiskLevel, values_callable=_vals, name="risk_level"), **kw)

def _istatus_col(**kw):
    return Column(Enum(InterventionStatus, values_callable=_vals,
                       name="intervention_status"), **kw)

def _priority_col(**kw):
    return Column(Enum(Priority, values_callable=_vals, name="priority_level"), **kw)

def _notif_col(**kw):
    return Column(Enum(NotificationType, values_callable=_vals,
                       name="notification_type"), **kw)

def _submission_status_col(**kw):
    return Column(Enum(SubmissionStatus, values_callable=_vals,
                       name="submission_status"), **kw)


# ═══════════════════════════════════════════════════════════════════════════════
# CORE MODELS  (extend_existing=True prevents crash on uvicorn --reload)
# ═══════════════════════════════════════════════════════════════════════════════

class User(Base):
    __tablename__  = "users"
    __table_args__ = {"extend_existing": True}

    id              = Column(Integer, primary_key=True, index=True)
    email           = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    name            = Column(String(255), nullable=False)
    role            = _role_col(nullable=False)
    is_active       = Column(Boolean, default=True)
    created_at      = Column(DateTime(timezone=True), server_default=func.now())
    last_login      = Column(DateTime(timezone=True))

    # Core relationships
    student       = relationship("Student",      back_populates="user",  uselist=False)
    professor     = relationship("Professor",    back_populates="user",  uselist=False)
    advisor       = relationship("Advisor",        back_populates="user",  uselist=False)
    notifications = relationship("Notification", back_populates="user")
    audit_logs    = relationship("AuditLog",     back_populates="user")
    # Assignment System
    assignments   = relationship("Assignment",   back_populates="uploader")


class Student(Base):
    __tablename__  = "students"
    __table_args__ = (
        Index("idx_student_semester", "id", "enrollment_date"),
        {"extend_existing": True},
    )

    id              = Column(Integer, primary_key=True, index=True)
    user_id         = Column(Integer, ForeignKey("users.id"), unique=True)
    student_number  = Column(String(50), unique=True, index=True)
    major           = Column(String(100))
    year            = Column(Integer)
    gpa             = Column(Float, default=0.0)
    enrollment_date = Column(DateTime(timezone=True))

    # Core relationships
    user               = relationship("User",             back_populates="student")
    enrollments        = relationship("Enrollment",       back_populates="student")
    attendances        = relationship("Attendance",       back_populates="student")
    activity_logs      = relationship("ActivityLog",      back_populates="student")
    risk_assessments   = relationship("RiskAssessment",   back_populates="student")
    intervention_plans = relationship("InterventionPlan",   back_populates="student")
    quiz_submissions   = relationship("QuizSubmission",   back_populates="student")
    # Assignment System
    assignment_submissions = relationship("AssignmentSubmission",
                                          back_populates="student")
    # Anti-Cheat
    quiz_violations    = relationship("QuizViolation",    back_populates="student",
                                      foreign_keys="QuizViolation.student_id")
    quiz_sessions      = relationship("QuizSession",        back_populates="student",
                                      foreign_keys="QuizSession.student_id")


class Professor(Base):
    __tablename__  = "professors"
    __table_args__ = {"extend_existing": True}

    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("users.id"), unique=True)
    department = Column(String(100))
    title      = Column(String(50))

    user    = relationship("User",   back_populates="professor")
    courses = relationship("Course", back_populates="professor")


class Advisor(Base):
    __tablename__  = "advisors"
    __table_args__ = {"extend_existing": True}

    id             = Column(Integer, primary_key=True, index=True)
    user_id        = Column(Integer, ForeignKey("users.id"), unique=True)
    specialization = Column(String(100))
    max_students   = Column(Integer, default=30)

    user               = relationship("User",             back_populates="advisor")
    intervention_plans = relationship("InterventionPlan",   back_populates="advisor")


class Course(Base):
    __tablename__  = "courses"
    __table_args__ = {"extend_existing": True}

    id           = Column(Integer, primary_key=True, index=True)
    code         = Column(String(20), unique=True, index=True)
    name         = Column(String(255), nullable=False)
    description  = Column(Text)
    credits      = Column(Integer, default=3)
    semester     = Column(String(20))
    year         = Column(Integer)
    professor_id = Column(Integer, ForeignKey("professors.id"))

    professor   = relationship("Professor",  back_populates="courses")
    enrollments = relationship("Enrollment", back_populates="course")
    attendances = relationship("Attendance", back_populates="course")
    quizzes     = relationship("Quiz",       back_populates="course")
    # Assignment System
    assignments = relationship("Assignment", back_populates="course")


class Enrollment(Base):
    __tablename__  = "enrollments"
    __table_args__ = {"extend_existing": True}

    id          = Column(Integer, primary_key=True, index=True)
    student_id  = Column(Integer, ForeignKey("students.id"))
    course_id   = Column(Integer, ForeignKey("courses.id"))
    grade       = Column(Float)
    status      = Column(String(20), default="active")
    enrolled_at = Column(DateTime(timezone=True), server_default=func.now())

    student = relationship("Student", back_populates="enrollments")
    course  = relationship("Course",  back_populates="enrollments")


class Attendance(Base):
    __tablename__  = "attendances"
    __table_args__ = {"extend_existing": True}

    id         = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    course_id  = Column(Integer, ForeignKey("courses.id"))
    date       = Column(DateTime(timezone=True))
    status     = Column(String(20))

    student = relationship("Student", back_populates="attendances")
    course  = relationship("Course",  back_populates="attendances")


class ActivityLog(Base):
    __tablename__  = "activity_logs"
    __table_args__ = {"extend_existing": True}

    id               = Column(Integer, primary_key=True, index=True)
    student_id       = Column(Integer, ForeignKey("students.id"))
    action           = Column(String(100))
    duration_minutes = Column(Integer)
    metadata_json    = Column(Text)
    timestamp        = Column(DateTime(timezone=True), server_default=func.now())

    student = relationship("Student", back_populates="activity_logs")


class RiskAssessment(Base):
    __tablename__  = "risk_assessments"
    __table_args__ = {"extend_existing": True}

    id                          = Column(Integer, primary_key=True, index=True)
    student_id                  = Column(Integer, ForeignKey("students.id"))
    risk_level                  = _risk_col()
    probability                 = Column(Float)
    grades_impact               = Column(Float)
    attendance_impact           = Column(Float)
    activity_impact             = Column(Float)
    dropout_probability         = Column(Float)
    graduation_delay_likelihood = Column(Float)
    scholarship_eligibility     = Column(Float)
    trend                       = Column(String(20))
    assessed_at                 = Column(DateTime(timezone=True), server_default=func.now())

    student = relationship("Student", back_populates="risk_assessments")


class InterventionPlan(Base):
    __tablename__  = "intervention_plans"
    __table_args__ = {"extend_existing": True}

    id           = Column(Integer, primary_key=True, index=True)
    student_id   = Column(Integer, ForeignKey("students.id"))
    advisor_id   = Column(Integer, ForeignKey("advisors.id"))
    title        = Column(String(255))
    description  = Column(Text)
    status       = _istatus_col(default=InterventionStatus.PENDING)
    priority     = _priority_col(default=Priority.MEDIUM)
    created_at   = Column(DateTime(timezone=True), server_default=func.now())
    deadline     = Column(DateTime(timezone=True))
    completed_at = Column(DateTime(timezone=True))

    student = relationship("Student",            back_populates="intervention_plans")
    advisor = relationship("Advisor",              back_populates="intervention_plans")
    actions = relationship("InterventionAction",   back_populates="plan")


class InterventionAction(Base):
    __tablename__  = "intervention_actions"
    __table_args__ = {"extend_existing": True}

    id           = Column(Integer, primary_key=True, index=True)
    plan_id      = Column(Integer, ForeignKey("intervention_plans.id"))
    description  = Column(Text)
    completed    = Column(Boolean, default=False)
    completed_at = Column(DateTime(timezone=True))
    order_index  = Column(Integer)

    plan = relationship("InterventionPlan", back_populates="actions")


class Notification(Base):
    __tablename__  = "notifications"
    __table_args__ = {"extend_existing": True}

    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("users.id"))
    title      = Column(String(255))
    message    = Column(Text)
    priority   = _priority_col(default=Priority.LOW)
    read       = Column(Boolean, default=False)
    type       = _notif_col()
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="notifications")


class Quiz(Base):
    __tablename__  = "quizzes"
    __table_args__ = {"extend_existing": True}

    id                = Column(Integer, primary_key=True, index=True)
    title             = Column(String(255))
    course_id         = Column(Integer, ForeignKey("courses.id"))
    duration_minutes  = Column(Integer)
    attempts_limit    = Column(Integer, default=1)
    start_time        = Column(DateTime(timezone=True))
    end_time          = Column(DateTime(timezone=True))
    shuffle_questions = Column(Boolean, default=False)
    randomize_options = Column(Boolean, default=False)
    status            = Column(String(20), default="draft")
    created_by        = Column(Integer, ForeignKey("users.id"))
    created_at        = Column(DateTime(timezone=True), server_default=func.now())

    # ── Anti-Cheat security columns ───────────────────────────────────────────
    secure_mode          = Column(Boolean, default=False)
    require_fullscreen   = Column(Boolean, default=False)
    detect_focus_loss    = Column(Boolean, default=True)
    detect_tab_switch    = Column(Boolean, default=True)
    block_copy_paste     = Column(Boolean, default=True)
    block_right_click    = Column(Boolean, default=True)
    block_shortcuts      = Column(Boolean, default=True)
    detect_devtools      = Column(Boolean, default=True)
    max_violations       = Column(Integer, default=3)
    auto_submit_on_limit = Column(Boolean, default=True)
    warning_message      = Column(Text, nullable=True)

    course      = relationship("Course",         back_populates="quizzes")
    questions   = relationship("Question",       back_populates="quiz")
    submissions = relationship("QuizSubmission", back_populates="quiz")
    # Anti-Cheat
    violations  = relationship("QuizViolation",  back_populates="quiz",
                               foreign_keys="QuizViolation.quiz_id")
    sessions    = relationship("QuizSession",    back_populates="quiz",
                               foreign_keys="QuizSession.quiz_id")


class Question(Base):
    __tablename__  = "questions"
    __table_args__ = {"extend_existing": True}

    id             = Column(Integer, primary_key=True, index=True)
    quiz_id        = Column(Integer, ForeignKey("quizzes.id"))
    type           = Column(String(20))
    text           = Column(Text)
    options_json   = Column(Text)
    correct_answer = Column(String(255))
    points         = Column(Integer, default=1)
    order_index    = Column(Integer)

    quiz = relationship("Quiz", back_populates="questions")


class QuizSubmission(Base):
    __tablename__  = "quiz_submissions"
    __table_args__ = {"extend_existing": True}

    id             = Column(Integer, primary_key=True, index=True)
    quiz_id        = Column(Integer, ForeignKey("quizzes.id"))
    student_id     = Column(Integer, ForeignKey("students.id"))
    answers_json   = Column(Text)
    score          = Column(Float)
    max_score      = Column(Float)
    submitted_at   = Column(DateTime(timezone=True), server_default=func.now())
    attempt_number = Column(Integer, default=1)
    graded_by      = Column(Integer, ForeignKey("users.id"))
    graded_at      = Column(DateTime(timezone=True))

    quiz    = relationship("Quiz",    back_populates="submissions")
    student = relationship("Student", back_populates="quiz_submissions")


class AuditLog(Base):
    __tablename__  = "audit_logs"
    __table_args__ = {"extend_existing": True}

    id          = Column(Integer, primary_key=True, index=True)
    user_id     = Column(Integer, ForeignKey("users.id"))
    action      = Column(String(100))
    entity_type = Column(String(50))
    entity_id   = Column(Integer)
    old_value   = Column(Text)
    new_value   = Column(Text)
    ip_address  = Column(String(45))
    timestamp   = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="audit_logs")


# ═══════════════════════════════════════════════════════════════════════════════
# ASSIGNMENT SYSTEM (v1.1)
# ═══════════════════════════════════════════════════════════════════════════════

class Assignment(Base):
    """Lab assignment created by a TA and associated with a course."""
    __tablename__  = "assignments"
    __table_args__ = {"extend_existing": True}

    id          = Column(Integer, primary_key=True, index=True)
    title       = Column(String(255), nullable=False)
    description = Column(Text)
    file_path   = Column(String(500))       # relative path under /uploads/assignments/
    uploaded_by = Column(Integer, ForeignKey("users.id"),    nullable=True)
    course_id   = Column(Integer, ForeignKey("courses.id"),  nullable=True)
    due_date    = Column(DateTime(timezone=True))
    created_at  = Column(DateTime(timezone=True), server_default=func.now())
    updated_at  = Column(DateTime(timezone=True), server_default=func.now(),
                           onupdate=func.now())

    uploader    = relationship("User",   back_populates="assignments")
    course      = relationship("Course", back_populates="assignments")
    submissions = relationship("AssignmentSubmission", back_populates="assignment",
                               cascade="all, delete-orphan")


class AssignmentSubmission(Base):
    """A student's submitted solution for an assignment.
    One submission per student per assignment — enforced by DB unique constraint.
    Re-submitting replaces the existing row (upsert in the API layer).
    """
    __tablename__  = "assignment_submissions"
    __table_args__ = (
        UniqueConstraint("assignment_id", "student_id", name="uq_submission"),
        {"extend_existing": True},
    )

    id              = Column(Integer, primary_key=True, index=True)
    assignment_id   = Column(Integer, ForeignKey("assignments.id",
                                                  ondelete="CASCADE"), nullable=False)
    student_id      = Column(Integer, ForeignKey("students.id",
                                                  ondelete="CASCADE"), nullable=False)
    submission_file = Column(String(500))   # relative path under /uploads/submissions/
    submitted_at    = Column(DateTime(timezone=True), server_default=func.now())
    status          = _submission_status_col(default=SubmissionStatus.SUBMITTED)
    grade           = Column(Float)
    feedback        = Column(Text)
    created_at      = Column(DateTime(timezone=True), server_default=func.now())
    updated_at      = Column(DateTime(timezone=True), server_default=func.now(),
                             onupdate=func.now())

    assignment = relationship("Assignment", back_populates="submissions")
    student    = relationship("Student",    back_populates="assignment_submissions")


# ═══════════════════════════════════════════════════════════════════════════════
# ANTI-CHEAT MODELS (v2.2)
# ═══════════════════════════════════════════════════════════════════════════════

class QuizViolation(Base):
    """Individual violation event recorded during a live quiz session.

    Each row represents one detected security event (tab switch, copy attempt,
    fullscreen exit, etc.). The cumulative violation_count at the time of the
    event is also stored so reports can reconstruct the escalation timeline.
    """
    __tablename__  = "quiz_violations"
    __table_args__ = (
        Index("idx_quiz_violations_quiz",    "quiz_id"),
        Index("idx_quiz_violations_student", "student_id"),
        Index("idx_quiz_violations_type",    "violation_type"),
        {"extend_existing": True},
    )

    id              = Column(Integer, primary_key=True, index=True)
    quiz_id         = Column(Integer, ForeignKey("quizzes.id",   ondelete="CASCADE"), nullable=False)
    student_id      = Column(Integer, ForeignKey("students.id",  ondelete="CASCADE"), nullable=False)
    submission_id   = Column(Integer, ForeignKey("quiz_submissions.id", ondelete="SET NULL"), nullable=True)

    # Violation type: tab_switch | focus_loss | window_blur | fullscreen_exit |
    #                 copy | paste | right_click | shortcut | devtools | auto_submitted
    violation_type  = Column(String(60), nullable=False)
    severity        = Column(String(20), nullable=False, default="warning")  # warning | high | critical
    violation_count = Column(Integer,    nullable=False, default=1)          # cumulative count at time of event
    metadata_json   = Column(Text,       nullable=True)                      # key combos, window sizes, etc.
    created_at      = Column(DateTime(timezone=True), server_default=func.now())

    quiz       = relationship("Quiz",             back_populates="violations",
                              foreign_keys=[quiz_id])
    student    = relationship("Student",          back_populates="quiz_violations",
                              foreign_keys=[student_id])
    submission = relationship("QuizSubmission",   foreign_keys=[submission_id])


class QuizSession(Base):
    """Aggregated security session record for one student's quiz attempt.

    Created when a student acknowledges the security warning and starts a quiz.
    Updated incrementally as violations are logged.
    Finalised on submission, auto-submission, or termination.
    """
    __tablename__  = "quiz_sessions"
    __table_args__ = (
        Index("idx_quiz_sessions_quiz",    "quiz_id"),
        Index("idx_quiz_sessions_student", "student_id"),
        Index("idx_quiz_sessions_status",  "status"),
        {"extend_existing": True},
    )

    id                = Column(Integer, primary_key=True, index=True)
    quiz_id           = Column(Integer, ForeignKey("quizzes.id",   ondelete="CASCADE"), nullable=False)
    student_id        = Column(Integer, ForeignKey("students.id",  ondelete="CASCADE"), nullable=False)

    started_at        = Column(DateTime(timezone=True), server_default=func.now())
    ended_at          = Column(DateTime(timezone=True), nullable=True)

    # Aggregated counters — incremented per violation type for fast dashboard queries
    violation_count   = Column(Integer, nullable=False, default=0)
    fullscreen_exits  = Column(Integer, nullable=False, default=0)
    focus_losses      = Column(Integer, nullable=False, default=0)
    tab_switches      = Column(Integer, nullable=False, default=0)
    copy_attempts     = Column(Integer, nullable=False, default=0)
    paste_attempts    = Column(Integer, nullable=False, default=0)
    right_clicks      = Column(Integer, nullable=False, default=0)
    devtools_attempts = Column(Integer, nullable=False, default=0)

    # Session lifecycle: active | submitted | auto_submitted | terminated
    status       = Column(String(30), nullable=False, default="active")
    final_reason = Column(Text,       nullable=True)
    browser_info = Column(Text,       nullable=True)
    ip_address   = Column(String(45), nullable=True)

    quiz    = relationship("Quiz",    back_populates="sessions",
                             foreign_keys=[quiz_id])
    student = relationship("Student", back_populates="quiz_sessions",
                             foreign_keys=[student_id])