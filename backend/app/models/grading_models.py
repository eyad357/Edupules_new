"""
EduGuard AI — Grading Workflow Models Extension
backend/app/models/grading_models.py

Extends existing models WITHOUT modifying them.
New tables: TAGradeEvent, StudentGradeAggregate, StudentGradeVersion, CourseGradeWeights
"""

import enum
import json
from sqlalchemy import (
    Column, Integer, String, Float, Numeric, Boolean,
    DateTime, Text, Date, ForeignKey, Enum, Index, UniqueConstraint
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base


# ── Enums ─────────────────────────────────────────────────────────────────────

class GradeStage(str, enum.Enum):
    DRAFT    = "draft"
    REVIEWED = "reviewed"
    FINAL    = "final"


class TAEventType(str, enum.Enum):
    ATTENDANCE      = "attendance"
    QUIZ_SCORE      = "quiz_score"
    PRACTICAL_SCORE = "practical_score"


# ── TAGradeEvent ──────────────────────────────────────────────────────────────

class TAGradeEvent(Base):
    """
    Raw, immutable TA input events.
    TAs do NOT write final grades — they submit events.
    """
    __tablename__ = "ta_grade_events"
    __table_args__ = (
        UniqueConstraint(
            "student_id", "course_id", "event_type",
            "event_date", "quiz_label", "practical_label",
            name="uq_ta_event"
        ),
        {"extend_existing": True},
    )

    id               = Column(Integer, primary_key=True, index=True)
    ta_user_id       = Column(Integer, ForeignKey("users.id"), nullable=False)
    student_id       = Column(Integer, ForeignKey("students.id"), nullable=False)
    course_id        = Column(Integer, ForeignKey("courses.id"), nullable=False)
    event_type       = Column(
        Enum(TAEventType, values_callable=lambda e: [m.value for m in e],
             name="ta_event_type"),
        nullable=False
    )
    event_date       = Column(Date, nullable=False, server_default=func.current_date())

    # Attendance
    attendance_status = Column(String(20))   # 'present' | 'absent'

    # Quiz
    quiz_label       = Column(String(100))
    quiz_score       = Column(Numeric(5, 2))
    quiz_max         = Column(Numeric(5, 2))

    # Practical
    practical_label  = Column(String(100))
    practical_score  = Column(Numeric(5, 2))
    practical_max    = Column(Numeric(5, 2))

    notes            = Column(Text)
    created_at       = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships (read-only, no back_populates to avoid polluting existing models)
    ta_user  = relationship("User",    foreign_keys=[ta_user_id])
    student  = relationship("Student", foreign_keys=[student_id])
    course   = relationship("Course",  foreign_keys=[course_id])


# ── StudentGradeAggregate ─────────────────────────────────────────────────────

class StudentGradeAggregate(Base):
    """
    Auto-computed grade summaries. Updated every time a TA event is processed.
    Stores quiz/practical/attendance data as JSONB for fast read.
    """
    __tablename__ = "student_grade_aggregates"
    __table_args__ = (
        UniqueConstraint("student_id", "course_id", name="uq_aggregate"),
        {"extend_existing": True},
    )

    id                    = Column(Integer, primary_key=True, index=True)
    student_id            = Column(Integer, ForeignKey("students.id"), nullable=False)
    course_id             = Column(Integer, ForeignKey("courses.id"), nullable=False)

    # Attendance
    total_sessions        = Column(Integer, default=0)
    attended_sessions     = Column(Integer, default=0)
    attendance_rate       = Column(Numeric(5, 2), default=0)

    # Quiz
    quiz_scores_json      = Column(JSONB, default=list)   # [{label, score, max}]
    quiz_avg              = Column(Numeric(5, 2), default=0)
    quiz_total            = Column(Numeric(5, 2), default=0)

    # Practical
    practical_scores_json = Column(JSONB, default=list)
    practical_score_total = Column(Numeric(5, 2), default=0)

    # Weighted
    weighted_score        = Column(Numeric(5, 2), default=0)
    last_computed_at      = Column(DateTime(timezone=True), server_default=func.now())

    student = relationship("Student", foreign_keys=[student_id])
    course  = relationship("Course",  foreign_keys=[course_id])


# ── StudentGradeVersion ───────────────────────────────────────────────────────

class StudentGradeVersion(Base):
    """
    Versioned grade snapshots that travel through draft → reviewed → final.
    Each stage creates a new version row; previous rows are preserved.
    """
    __tablename__ = "student_grade_versions"
    __table_args__ = {"extend_existing": True}

    id               = Column(Integer, primary_key=True, index=True)
    student_id       = Column(Integer, ForeignKey("students.id"), nullable=False)
    course_id        = Column(Integer, ForeignKey("courses.id"), nullable=False)
    stage            = Column(
        Enum(GradeStage, values_callable=lambda e: [m.value for m in e],
             name="grade_stage"),
        nullable=False, default=GradeStage.DRAFT
    )
    version_number   = Column(Integer, nullable=False, default=1)

    # Snapshot of computed scores
    attendance_rate  = Column(Numeric(5, 2))
    quiz_avg         = Column(Numeric(5, 2))
    practical_total  = Column(Numeric(5, 2))
    weighted_score   = Column(Numeric(5, 2))

    # Professor additions
    bonus_marks      = Column(Numeric(5, 2), default=0)
    coursework_marks = Column(Numeric(5, 2), default=0)
    professor_notes  = Column(Text)

    # Final computed
    final_grade      = Column(Numeric(5, 2))

    # Approval chain
    submitted_by_ta   = Column(Integer, ForeignKey("users.id"))
    reviewed_by_prof  = Column(Integer, ForeignKey("users.id"))
    approved_by_admin = Column(Integer, ForeignKey("users.id"))
    submitted_at      = Column(DateTime(timezone=True))
    reviewed_at       = Column(DateTime(timezone=True))
    approved_at       = Column(DateTime(timezone=True))

    # Full JSON snapshot for rollback
    snapshot_json    = Column(JSONB)
    created_at       = Column(DateTime(timezone=True), server_default=func.now())

    student      = relationship("Student", foreign_keys=[student_id])
    course       = relationship("Course",  foreign_keys=[course_id])
    ta_user      = relationship("User",    foreign_keys=[submitted_by_ta])
    prof_user    = relationship("User",    foreign_keys=[reviewed_by_prof])
    admin_user   = relationship("User",    foreign_keys=[approved_by_admin])


# ── CourseGradeWeights ────────────────────────────────────────────────────────

class CourseGradeWeights(Base):
    """
    Professor-configurable grade weight formula per course.
    Weights (%) must sum to 100.
    """
    __tablename__ = "course_grade_weights"
    __table_args__ = {"extend_existing": True}

    id                = Column(Integer, primary_key=True, index=True)
    course_id         = Column(Integer, ForeignKey("courses.id"), unique=True, nullable=False)
    attendance_weight = Column(Numeric(4, 2), default=10)
    quiz_weight       = Column(Numeric(4, 2), default=30)
    practical_weight  = Column(Numeric(4, 2), default=40)
    coursework_weight = Column(Numeric(4, 2), default=20)
    max_quiz_score    = Column(Numeric(5, 2), default=100)
    max_practical     = Column(Numeric(5, 2), default=100)
    total_sessions    = Column(Integer, default=25)
    updated_by        = Column(Integer, ForeignKey("users.id"))
    updated_at        = Column(DateTime(timezone=True), server_default=func.now())

    course     = relationship("Course", foreign_keys=[course_id])
    updated_by_user = relationship("User", foreign_keys=[updated_by])
