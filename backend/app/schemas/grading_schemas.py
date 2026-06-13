"""
EduGuard AI — Grading Workflow Schemas
backend/app/schemas/grading_schemas.py
"""

from __future__ import annotations
from datetime import date, datetime
from typing import List, Optional, Any, Dict
from pydantic import BaseModel, validator, Field
from enum import Enum


# ── Enums ─────────────────────────────────────────────────────────────────────

class TAEventType(str, Enum):
    ATTENDANCE      = "attendance"
    QUIZ_SCORE      = "quiz_score"
    PRACTICAL_SCORE = "practical_score"

class GradeStage(str, Enum):
    DRAFT    = "draft"
    REVIEWED = "reviewed"
    FINAL    = "final"

class AttendanceStatus(str, Enum):
    PRESENT = "present"
    ABSENT  = "absent"


# ── TA Event Schemas ──────────────────────────────────────────────────────────

class TAEventCreate(BaseModel):
    student_id:        int
    course_id:         int
    event_type:        TAEventType
    event_date:        date = Field(default_factory=date.today)

    # Attendance
    attendance_status: Optional[AttendanceStatus] = None

    # Quiz
    quiz_label:        Optional[str] = None
    quiz_score:        Optional[float] = None
    quiz_max:          Optional[float] = None

    # Practical
    practical_label:   Optional[str] = None
    practical_score:   Optional[float] = None
    practical_max:     Optional[float] = None

    notes:             Optional[str] = None

    @validator("quiz_score")
    def quiz_score_valid(cls, v, values):
        if v is not None:
            if v < 0:
                raise ValueError("Quiz score cannot be negative")
            max_score = values.get("quiz_max")
            if max_score and v > max_score:
                raise ValueError(f"Quiz score {v} exceeds max {max_score}")
        return v

    @validator("practical_score")
    def practical_score_valid(cls, v, values):
        if v is not None:
            if v < 0:
                raise ValueError("Practical score cannot be negative")
            max_score = values.get("practical_max")
            if max_score and v > max_score:
                raise ValueError(f"Practical score {v} exceeds max {max_score}")
        return v

    @validator("event_type")
    def validate_event_fields(cls, v, values):
        return v  # field-level validators handle specific types


class TAEventResponse(BaseModel):
    id:               int
    ta_user_id:       int
    student_id:       int
    course_id:        int
    event_type:       TAEventType
    event_date:       date
    attendance_status: Optional[str]
    quiz_label:       Optional[str]
    quiz_score:       Optional[float]
    quiz_max:         Optional[float]
    practical_label:  Optional[str]
    practical_score:  Optional[float]
    practical_max:    Optional[float]
    notes:            Optional[str]
    created_at:       datetime
    student_name:     Optional[str] = None

    class Config:
        from_attributes = True


# ── Aggregate Schemas ─────────────────────────────────────────────────────────

class QuizScoreItem(BaseModel):
    label: str
    score: float
    max:   float

class PracticalScoreItem(BaseModel):
    label: str
    score: float
    max:   float

class GradeAggregateResponse(BaseModel):
    student_id:           int
    course_id:            int
    student_name:         Optional[str] = None
    student_number:       Optional[str] = None
    total_sessions:       int
    attended_sessions:    int
    attendance_rate:      float
    quiz_scores:          List[QuizScoreItem]
    quiz_avg:             float
    quiz_total:           float
    practical_scores:     List[PracticalScoreItem]
    practical_score_total: float
    weighted_score:       float
    last_computed_at:     Optional[datetime]
    current_stage:        Optional[str] = None

    class Config:
        from_attributes = True


# ── Grade Version Schemas ─────────────────────────────────────────────────────

class GradeVersionCreate(BaseModel):
    student_id:      int
    course_id:       int
    stage:           GradeStage = GradeStage.DRAFT


class ProfessorReviewInput(BaseModel):
    """Professor adds bonus, coursework, notes then sends to admin."""
    student_ids:      List[int]
    course_id:        int
    bonus_marks:      float = 0.0
    coursework_marks: float = 0.0
    professor_notes:  Optional[str] = None

    @validator("bonus_marks", "coursework_marks")
    def non_negative(cls, v):
        if v < 0:
            raise ValueError("Marks cannot be negative")
        return v


class AdminApprovalInput(BaseModel):
    student_ids: List[int]
    course_id:   int
    approved:    bool = True
    admin_notes: Optional[str] = None


class GradeVersionResponse(BaseModel):
    id:               int
    student_id:       int
    course_id:        int
    student_name:     Optional[str] = None
    stage:            str
    version_number:   int
    attendance_rate:  Optional[float]
    quiz_avg:         Optional[float]
    practical_total:  Optional[float]
    weighted_score:   Optional[float]
    bonus_marks:      Optional[float]
    coursework_marks: Optional[float]
    professor_notes:  Optional[str]
    final_grade:      Optional[float]
    submitted_at:     Optional[datetime]
    reviewed_at:      Optional[datetime]
    approved_at:      Optional[datetime]
    created_at:       datetime

    class Config:
        from_attributes = True


# ── Audit Log Schemas ─────────────────────────────────────────────────────────

class AuditLogEntry(BaseModel):
    id:           int
    timestamp:    datetime
    actor_name:   str
    actor_role:   str
    action:       str
    entity_type:  str
    entity_id:    Optional[int]
    old_value:    Optional[str]
    new_value:    Optional[str]
    student_name: Optional[str] = None

    class Config:
        from_attributes = True


# ── Course Weights Schemas ────────────────────────────────────────────────────

class CourseWeightsUpdate(BaseModel):
    attendance_weight: float = 10.0
    quiz_weight:       float = 30.0
    practical_weight:  float = 40.0
    coursework_weight: float = 20.0
    max_quiz_score:    float = 100.0
    max_practical:     float = 100.0
    total_sessions:    int   = 25

    @validator("attendance_weight", "quiz_weight", "practical_weight", "coursework_weight")
    def weight_valid(cls, v):
        if v < 0 or v > 100:
            raise ValueError("Weight must be between 0 and 100")
        return v

    @validator("coursework_weight")
    def weights_sum_100(cls, v, values):
        total = (
            values.get("attendance_weight", 0) +
            values.get("quiz_weight", 0) +
            values.get("practical_weight", 0) +
            v
        )
        if abs(total - 100) > 0.01:
            raise ValueError(f"Weights must sum to 100, got {total}")
        return v


class CourseWeightsResponse(BaseModel):
    course_id:         int
    attendance_weight: float
    quiz_weight:       float
    practical_weight:  float
    coursework_weight: float
    max_quiz_score:    float
    max_practical:     float
    total_sessions:    int

    class Config:
        from_attributes = True


# ── Validation Error Response ─────────────────────────────────────────────────

class ValidationErrorResponse(BaseModel):
    error:   str
    details: List[str]
    field:   Optional[str] = None


# ── Excel Export ──────────────────────────────────────────────────────────────

class ExcelExportRequest(BaseModel):
    course_id: int
    stage:     Optional[GradeStage] = None   # None = export all stages
