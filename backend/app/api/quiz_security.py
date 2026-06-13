"""
backend/app/api/quiz_security.py
NEW FILE — Anti-Cheating / Secure Quiz Mode API

Mount in main.py:
    from app.api import quiz_security
    app.include_router(quiz_security.router, prefix="/api/v1/quiz-security", tags=["Quiz Security"])
"""

from __future__ import annotations

import json
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.db.database import get_db
from app.api.auth import get_current_user
from app.models.models import User, Quiz, Student, QuizSubmission
from app.models.models import QuizViolation, QuizSession
router = APIRouter()


# ── helpers ───────────────────────────────────────────────────────────────────

def _require_professor_or_admin(user: User) -> None:
    role = user.role.value if hasattr(user.role, "value") else str(user.role)
    if role not in ("professor", "admin"):
        raise HTTPException(status_code=403, detail="Professor/Admin access required")


def _get_quiz_or_404(quiz_id: int, db: Session) -> Quiz:
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    return quiz


def _get_student_or_404(student_id: int, db: Session) -> Student:
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    return student


# ── Pydantic schemas ──────────────────────────────────────────────────────────

class QuizSecuritySettingsUpdate(BaseModel):
    secure_mode:          bool = False
    require_fullscreen:   bool = False
    detect_focus_loss:    bool = True
    detect_tab_switch:    bool = True
    block_copy_paste:     bool = True
    block_right_click:    bool = True
    block_shortcuts:      bool = True
    detect_devtools:      bool = True
    max_violations:       int  = 3
    auto_submit_on_limit: bool = True
    warning_message:      Optional[str] = None


class QuizSecuritySettingsResponse(QuizSecuritySettingsUpdate):
    quiz_id: int

    class Config:
        from_attributes = True


class SessionStartRequest(BaseModel):
    student_id:   int
    browser_info: Optional[str] = None


class SessionStartResponse(BaseModel):
    session_id:       int
    quiz_id:          int
    student_id:       int
    violation_count:  int
    max_violations:   int
    security_settings: dict


class ViolationLogRequest(BaseModel):
    student_id:     int
    violation_type: str   # tab_switch|focus_loss|fullscreen_exit|copy|paste|right_click|shortcut|devtools
    metadata:       Optional[dict] = None


class ViolationLogResponse(BaseModel):
    violation_id:    int
    violation_count: int
    max_violations:  int
    auto_submit:     bool
    should_terminate: bool   # True when limit is hit and auto_submit is on
    severity:        str
    message:         str


class SessionEndRequest(BaseModel):
    student_id: int
    reason:     str = "submitted"   # submitted | auto_submitted | terminated


class MonitoringRow(BaseModel):
    session_id:       int
    student_name:     str
    student_number:   str
    quiz_title:       str
    course_id:        int
    started_at:       Optional[str]
    ended_at:         Optional[str]
    status:           str
    violation_count:  int
    fullscreen_exits: int
    focus_losses:     int
    tab_switches:     int
    copy_attempts:    int
    paste_attempts:   int
    right_clicks:     int
    devtools_attempts:int

    class Config:
        from_attributes = True


# ── Security settings endpoints ───────────────────────────────────────────────

@router.get("/settings/{quiz_id}", response_model=QuizSecuritySettingsResponse)
def get_security_settings(
    quiz_id: int,
    db:      Session = Depends(get_db),
    user:    User    = Depends(get_current_user),
):
    """Return security settings for a quiz. Accessible by professors and students alike."""
    quiz = _get_quiz_or_404(quiz_id, db)
    return QuizSecuritySettingsResponse(
        quiz_id              = quiz.id,
        secure_mode          = getattr(quiz, "secure_mode",          False),
        require_fullscreen   = getattr(quiz, "require_fullscreen",   False),
        detect_focus_loss    = getattr(quiz, "detect_focus_loss",    True),
        detect_tab_switch    = getattr(quiz, "detect_tab_switch",    True),
        block_copy_paste     = getattr(quiz, "block_copy_paste",     True),
        block_right_click    = getattr(quiz, "block_right_click",    True),
        block_shortcuts      = getattr(quiz, "block_shortcuts",      True),
        detect_devtools      = getattr(quiz, "detect_devtools",      True),
        max_violations       = getattr(quiz, "max_violations",       3),
        auto_submit_on_limit = getattr(quiz, "auto_submit_on_limit", True),
        warning_message      = getattr(quiz, "warning_message",      None),
    )


@router.put("/settings/{quiz_id}", response_model=QuizSecuritySettingsResponse)
def update_security_settings(
    quiz_id:  int,
    payload:  QuizSecuritySettingsUpdate,
    db:       Session = Depends(get_db),
    user:     User    = Depends(get_current_user),
):
    """Update security configuration for a quiz (professor/admin only)."""
    _require_professor_or_admin(user)
    quiz = _get_quiz_or_404(quiz_id, db)

    for field, value in payload.dict().items():
        setattr(quiz, field, value)

    db.commit()
    db.refresh(quiz)

    return QuizSecuritySettingsResponse(quiz_id=quiz.id, **payload.dict())


# ── Session management ────────────────────────────────────────────────────────

@router.post("/sessions/{quiz_id}/start", response_model=SessionStartResponse)
def start_session(
    quiz_id: int,
    payload: SessionStartRequest,
    request: Request,
    db:      Session = Depends(get_db),
    user:    User    = Depends(get_current_user),
):
    """Called when a student acknowledges the warning dialog and begins the quiz."""
    quiz    = _get_quiz_or_404(quiz_id, db)
    student = _get_student_or_404(payload.student_id, db)

    # Upsert: one active session per student+quiz
    existing = db.query(QuizSession).filter_by(
        quiz_id=quiz_id, student_id=student.id
    ).first()

    if existing and existing.status == "active":
        session = existing
    else:
        session = QuizSession(
            quiz_id      = quiz_id,
            student_id   = student.id,
            browser_info = payload.browser_info,
            ip_address   = request.client.host if request.client else None,
            status       = "active",
        )
        db.add(session)
        db.commit()
        db.refresh(session)

    security = {
        "secure_mode":          getattr(quiz, "secure_mode",          False),
        "require_fullscreen":   getattr(quiz, "require_fullscreen",   False),
        "detect_focus_loss":    getattr(quiz, "detect_focus_loss",    True),
        "detect_tab_switch":    getattr(quiz, "detect_tab_switch",    True),
        "block_copy_paste":     getattr(quiz, "block_copy_paste",     True),
        "block_right_click":    getattr(quiz, "block_right_click",    True),
        "block_shortcuts":      getattr(quiz, "block_shortcuts",      True),
        "detect_devtools":      getattr(quiz, "detect_devtools",      True),
        "max_violations":       getattr(quiz, "max_violations",       3),
        "auto_submit_on_limit": getattr(quiz, "auto_submit_on_limit", True),
        "warning_message":      getattr(quiz, "warning_message",      None),
    }

    return SessionStartResponse(
        session_id       = session.id,
        quiz_id          = quiz_id,
        student_id       = student.id,
        violation_count  = session.violation_count,
        max_violations   = getattr(quiz, "max_violations", 3),
        security_settings= security,
    )


@router.post("/sessions/{quiz_id}/end")
def end_session(
    quiz_id: int,
    payload: SessionEndRequest,
    db:      Session = Depends(get_db),
    user:    User    = Depends(get_current_user),
):
    """Mark session as ended (submitted/terminated)."""
    session = db.query(QuizSession).filter_by(
        quiz_id=quiz_id, student_id=payload.student_id
    ).first()
    if session:
        session.ended_at    = datetime.utcnow()
        session.status      = payload.reason
        session.final_reason= payload.reason
        db.commit()
    return {"ok": True}


# ── Violation logging ─────────────────────────────────────────────────────────

VIOLATION_FIELD_MAP = {
    "fullscreen_exit": "fullscreen_exits",
    "focus_loss":      "focus_losses",
    "tab_switch":      "tab_switches",
    "copy":            "copy_attempts",
    "paste":           "paste_attempts",
    "right_click":     "right_clicks",
    "devtools":        "devtools_attempts",
    "shortcut":        None,   # no dedicated counter
    "window_blur":     "focus_losses",
}


@router.post("/violations/{quiz_id}", response_model=ViolationLogResponse)
def log_violation(
    quiz_id: int,
    payload: ViolationLogRequest,
    db:      Session = Depends(get_db),
    user:    User    = Depends(get_current_user),
):
    """
    Record a single violation event.
    Returns current totals and whether the quiz should be auto-submitted.
    """
    quiz    = _get_quiz_or_404(quiz_id, db)
    student = _get_student_or_404(payload.student_id, db)

    # Fetch or lazily create session
    session = db.query(QuizSession).filter_by(
        quiz_id=quiz_id, student_id=student.id
    ).first()
    if not session:
        session = QuizSession(quiz_id=quiz_id, student_id=student.id, status="active")
        db.add(session)
        db.flush()

    if session.status != "active":
        raise HTTPException(status_code=409, detail="Session is no longer active")

    # Increment session counters
    session.violation_count += 1
    field = VIOLATION_FIELD_MAP.get(payload.violation_type)
    if field:
        setattr(session, field, getattr(session, field, 0) + 1)

    max_viol     = getattr(quiz, "max_violations",       3)
    auto_submit  = getattr(quiz, "auto_submit_on_limit", True)
    count        = session.violation_count
    should_term  = count >= max_viol and auto_submit

    severity = "critical" if should_term else ("high" if count >= max_viol - 1 else "warning")

    # Persist violation record
    violation = QuizViolation(
        quiz_id        = quiz_id,
        student_id     = student.id,
        violation_type = payload.violation_type,
        severity       = severity,
        violation_count= count,
        metadata_json  = json.dumps(payload.metadata) if payload.metadata else None,
    )
    db.add(violation)

    if should_term:
        session.status      = "auto_submitted"
        session.ended_at    = datetime.utcnow()
        session.final_reason= f"Auto-submitted after {count} violations"

    db.commit()

    # Human-readable message
    if should_term:
        message = f"Violation limit reached ({count}/{max_viol}). Quiz auto-submitted."
    elif count == max_viol - 1:
        message = f"Warning: {count}/{max_viol} violations. Next violation will auto-submit."
    elif count == 1:
        message = "First violation recorded. Please follow the exam rules."
    else:
        message = f"Violation #{count} recorded ({payload.violation_type.replace('_', ' ')})."

    return ViolationLogResponse(
        violation_id     = violation.id,
        violation_count  = count,
        max_violations   = max_viol,
        auto_submit      = auto_submit,
        should_terminate = should_term,
        severity         = severity,
        message          = message,
    )


# ── Professor monitoring dashboard ────────────────────────────────────────────

@router.get("/monitoring", response_model=List[MonitoringRow])
def get_monitoring(
    quiz_id:    Optional[int]  = None,
    course_id:  Optional[int]  = None,
    student_id: Optional[int]  = None,
    status:     Optional[str]  = None,
    db:         Session        = Depends(get_db),
    user:       User           = Depends(get_current_user),
):
    """Aggregated monitoring view for professor integrity dashboard."""
    _require_professor_or_admin(user)

    q = (
        db.query(QuizSession)
        .join(Quiz,    QuizSession.quiz_id    == Quiz.id)
        .join(Student, QuizSession.student_id == Student.id)
    )
    if quiz_id:    q = q.filter(QuizSession.quiz_id    == quiz_id)
    if course_id:  q = q.filter(Quiz.course_id         == course_id)
    if student_id: q = q.filter(QuizSession.student_id == student_id)
    if status:     q = q.filter(QuizSession.status      == status)

    rows = q.order_by(QuizSession.started_at.desc()).all()

    result = []
    for s in rows:
        result.append(MonitoringRow(
            session_id       = s.id,
            student_name     = s.student.user.name if s.student and s.student.user else "Unknown",
            student_number   = s.student.student_number if s.student else "",
            quiz_title       = s.quiz.title if s.quiz else "",
            course_id        = s.quiz.course_id if s.quiz else 0,
            started_at       = s.started_at.isoformat() if s.started_at else None,
            ended_at         = s.ended_at.isoformat()   if s.ended_at   else None,
            status           = s.status,
            violation_count  = s.violation_count,
            fullscreen_exits = s.fullscreen_exits,
            focus_losses     = s.focus_losses,
            tab_switches     = s.tab_switches,
            copy_attempts    = s.copy_attempts,
            paste_attempts   = s.paste_attempts,
            right_clicks     = s.right_clicks,
            devtools_attempts= s.devtools_attempts,
        ))
    return result


@router.get("/violations/{quiz_id}")
def get_violations_for_quiz(
    quiz_id:    int,
    student_id: Optional[int] = None,
    db:         Session       = Depends(get_db),
    user:       User          = Depends(get_current_user),
):
    """Detailed violation list for a specific quiz (professor/admin only)."""
    _require_professor_or_admin(user)
    q = db.query(QuizViolation).filter(QuizViolation.quiz_id == quiz_id)
    if student_id:
        q = q.filter(QuizViolation.student_id == student_id)
    violations = q.order_by(QuizViolation.created_at.asc()).all()

    return [
        {
            "id":             v.id,
            "student_id":     v.student_id,
            "violation_type": v.violation_type,
            "severity":       v.severity,
            "violation_count":v.violation_count,
            "metadata":       json.loads(v.metadata_json) if v.metadata_json else None,
            "created_at":     v.created_at.isoformat(),
        }
        for v in violations
    ]
