"""
EduGuard AI — Grading Workflow API Router
backend/app/api/grading.py

Routes:
  POST   /grading/events                    TA: submit event
  GET    /grading/events/{course_id}        TA/Prof: list events
  GET    /grading/aggregates/{course_id}    TA/Prof: computed summaries
  POST   /grading/submit-draft/{course_id}  TA: push to professor
  GET    /grading/versions/{course_id}      Prof/Admin: list versions
  POST   /grading/review                    Prof: add bonus/coursework
  POST   /grading/approve                   Admin: final approval
  POST   /grading/rollback/{version_id}     Any: rollback version
  GET    /grading/audit                     Any: audit trail
  POST   /grading/weights/{course_id}       Prof: update weights
  GET    /grading/weights/{course_id}       Any: get weights
  GET    /grading/export/{course_id}        Prof/Admin: Excel download
"""

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import List, Optional
import io

from app.db.database import get_db
from app.api.auth import get_current_user
from app.models.models import User
from app.models.grading_models import (
    TAGradeEvent, StudentGradeAggregate, StudentGradeVersion,
    CourseGradeWeights, GradeStage
)
from app.schemas.grading_schemas import (
    TAEventCreate, TAEventResponse,
    GradeAggregateResponse, QuizScoreItem, PracticalScoreItem,
    GradeVersionResponse,
    ProfessorReviewInput, AdminApprovalInput,
    CourseWeightsUpdate, CourseWeightsResponse,
    ValidationErrorResponse,
)
from app.services.grading_service import (
    submit_ta_event, get_ta_events, get_course_aggregates,
    create_draft_versions, professor_review, admin_approve,
    rollback_to_version, get_grading_audit_trail,
    update_course_weights, generate_excel_export,
    ValidationError,
)

router = APIRouter(prefix="/grading", tags=["Grading Workflow"])


def _require_roles(*roles):
    def dep(current_user: User = Depends(get_current_user)):
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required roles: {roles}"
            )
        return current_user
    return dep


# ── TA: Submit Event ──────────────────────────────────────────────────────────

@router.post("/events", status_code=201)
def api_submit_event(
    payload: TAEventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_roles("ta", "professor", "admin")),
):
    """TA submits an attendance, quiz, or practical score event."""
    try:
        event = submit_ta_event(db, current_user.id, payload)
        return {
            "success": True,
            "event_id": event.id,
            "message": f"{payload.event_type} event recorded successfully",
        }
    except ValidationError as e:
        raise HTTPException(
            status_code=422,
            detail={"error": "Validation failed", "details": e.details}
        )


# ── Get Events ────────────────────────────────────────────────────────────────

@router.get("/events/{course_id}", response_model=List[TAEventResponse])
def api_get_events(
    course_id: int,
    student_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_roles("ta", "professor", "admin")),
):
    events = get_ta_events(db, course_id, student_id)
    result = []
    for e in events:
        student_name = None
        if e.student:
            student_name = e.student.user.name if e.student.user else None
        result.append(TAEventResponse(
            id=e.id,
            ta_user_id=e.ta_user_id,
            student_id=e.student_id,
            course_id=e.course_id,
            event_type=e.event_type,
            event_date=e.event_date,
            attendance_status=e.attendance_status,
            quiz_label=e.quiz_label,
            quiz_score=float(e.quiz_score) if e.quiz_score is not None else None,
            quiz_max=float(e.quiz_max) if e.quiz_max is not None else None,
            practical_label=e.practical_label,
            practical_score=float(e.practical_score) if e.practical_score is not None else None,
            practical_max=float(e.practical_max) if e.practical_max is not None else None,
            notes=e.notes,
            created_at=e.created_at,
            student_name=student_name,
        ))
    return result


# ── Get Aggregates ────────────────────────────────────────────────────────────

@router.get("/aggregates/{course_id}", response_model=List[GradeAggregateResponse])
def api_get_aggregates(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_roles("ta", "professor", "admin")),
):
    aggs = get_course_aggregates(db, course_id)
    result = []
    for agg in aggs:
        student_name = None
        student_number = None
        if agg.student:
            student_name = agg.student.user.name if agg.student.user else None
            student_number = agg.student.student_number

        # Get current stage
        latest_version = db.query(StudentGradeVersion).filter(
            StudentGradeVersion.student_id == agg.student_id,
            StudentGradeVersion.course_id == course_id,
        ).order_by(StudentGradeVersion.version_number.desc()).first()

        result.append(GradeAggregateResponse(
            student_id=agg.student_id,
            course_id=agg.course_id,
            student_name=student_name,
            student_number=student_number,
            total_sessions=agg.total_sessions or 0,
            attended_sessions=agg.attended_sessions or 0,
            attendance_rate=float(agg.attendance_rate or 0),
            quiz_scores=[QuizScoreItem(**q) for q in (agg.quiz_scores_json or [])],
            quiz_avg=float(agg.quiz_avg or 0),
            quiz_total=float(agg.quiz_total or 0),
            practical_scores=[PracticalScoreItem(**p) for p in (agg.practical_scores_json or [])],
            practical_score_total=float(agg.practical_score_total or 0),
            weighted_score=float(agg.weighted_score or 0),
            last_computed_at=agg.last_computed_at,
            current_stage=latest_version.stage if latest_version else None,
        ))
    return result


# ── TA: Submit Draft to Professor ─────────────────────────────────────────────

@router.post("/submit-draft/{course_id}")
def api_submit_draft(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_roles("ta", "professor", "admin")),
):
    """Snapshot current aggregates into grade versions (stage=draft)."""
    versions = create_draft_versions(db, current_user.id, course_id)
    return {
        "success": True,
        "versions_created": len(versions),
        "message": f"Draft grades submitted for {len(versions)} students — ready for professor review",
    }


# ── Get Versions ──────────────────────────────────────────────────────────────

@router.get("/versions/{course_id}", response_model=List[GradeVersionResponse])
def api_get_versions(
    course_id: int,
    stage: Optional[str] = None,
    student_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_roles("ta", "professor", "admin")),
):
    q = db.query(StudentGradeVersion).filter(StudentGradeVersion.course_id == course_id)
    if stage:
        q = q.filter(StudentGradeVersion.stage == stage)
    if student_id:
        q = q.filter(StudentGradeVersion.student_id == student_id)
    versions = q.order_by(
        StudentGradeVersion.student_id,
        StudentGradeVersion.version_number.desc()
    ).all()

    result = []
    for v in versions:
        student_name = None
        if v.student and v.student.user:
            student_name = v.student.user.name
        result.append(GradeVersionResponse(
            id=v.id,
            student_id=v.student_id,
            course_id=v.course_id,
            student_name=student_name,
            stage=v.stage,
            version_number=v.version_number,
            attendance_rate=float(v.attendance_rate) if v.attendance_rate is not None else None,
            quiz_avg=float(v.quiz_avg) if v.quiz_avg is not None else None,
            practical_total=float(v.practical_total) if v.practical_total is not None else None,
            weighted_score=float(v.weighted_score) if v.weighted_score is not None else None,
            bonus_marks=float(v.bonus_marks) if v.bonus_marks is not None else None,
            coursework_marks=float(v.coursework_marks) if v.coursework_marks is not None else None,
            professor_notes=v.professor_notes,
            final_grade=float(v.final_grade) if v.final_grade is not None else None,
            submitted_at=v.submitted_at,
            reviewed_at=v.reviewed_at,
            approved_at=v.approved_at,
            created_at=v.created_at,
        ))
    return result


# ── Professor: Review ─────────────────────────────────────────────────────────

@router.post("/review")
def api_professor_review(
    payload: ProfessorReviewInput,
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_roles("professor", "admin")),
):
    updated = professor_review(db, current_user.id, payload)
    return {
        "success": True,
        "reviewed_count": len(updated),
        "message": f"{len(updated)} student grades reviewed and ready for admin approval",
    }


# ── Admin: Approve ────────────────────────────────────────────────────────────

@router.post("/approve")
def api_admin_approve(
    payload: AdminApprovalInput,
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_roles("admin")),
):
    approved = admin_approve(db, current_user.id, payload)
    action = "approved" if payload.approved else "returned to draft"
    return {
        "success": True,
        "count": len(approved),
        "message": f"{len(approved)} grades {action}",
    }


# ── Rollback ──────────────────────────────────────────────────────────────────

@router.post("/rollback/{version_id}")
def api_rollback(
    version_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_roles("professor", "admin")),
):
    try:
        new_version = rollback_to_version(db, current_user.id, version_id)
        return {
            "success": True,
            "new_version_id": new_version.id,
            "message": f"Rolled back to version {version_id} — new draft created",
        }
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


# ── Audit Trail ──────────────────────────────────────────────────────────────

@router.get("/audit")
def api_audit_trail(
    course_id: Optional[int] = None,
    student_id: Optional[int] = None,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_roles("professor", "admin")),
):
    logs = get_grading_audit_trail(db, course_id, student_id, limit)
    return {"count": len(logs), "logs": logs}


# ── Weights ───────────────────────────────────────────────────────────────────

@router.post("/weights/{course_id}", response_model=CourseWeightsResponse)
def api_update_weights(
    course_id: int,
    payload: CourseWeightsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_roles("professor", "admin")),
):
    weights = update_course_weights(db, current_user.id, course_id, payload)
    return CourseWeightsResponse(
        course_id=weights.course_id,
        attendance_weight=float(weights.attendance_weight),
        quiz_weight=float(weights.quiz_weight),
        practical_weight=float(weights.practical_weight),
        coursework_weight=float(weights.coursework_weight),
        max_quiz_score=float(weights.max_quiz_score),
        max_practical=float(weights.max_practical),
        total_sessions=weights.total_sessions,
    )


@router.get("/weights/{course_id}", response_model=CourseWeightsResponse)
def api_get_weights(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    weights = db.query(CourseGradeWeights).filter_by(course_id=course_id).first()
    if not weights:
        # Return defaults
        return CourseWeightsResponse(
            course_id=course_id,
            attendance_weight=10.0, quiz_weight=30.0,
            practical_weight=40.0, coursework_weight=20.0,
            max_quiz_score=100.0, max_practical=100.0,
            total_sessions=25,
        )
    return CourseWeightsResponse(
        course_id=weights.course_id,
        attendance_weight=float(weights.attendance_weight),
        quiz_weight=float(weights.quiz_weight),
        practical_weight=float(weights.practical_weight),
        coursework_weight=float(weights.coursework_weight),
        max_quiz_score=float(weights.max_quiz_score),
        max_practical=float(weights.max_practical),
        total_sessions=weights.total_sessions,
    )


# ── Excel Export ──────────────────────────────────────────────────────────────

@router.get("/export/{course_id}")
def api_export_excel(
    course_id: int,
    stage: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_roles("professor", "admin")),
):
    """Download multi-sheet Excel report for a course."""
    try:
        xlsx_bytes = generate_excel_export(db, course_id, stage)
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))

    filename = f"grades_course_{course_id}"
    if stage:
        filename += f"_{stage}"
    filename += ".xlsx"

    return StreamingResponse(
        io.BytesIO(xlsx_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
