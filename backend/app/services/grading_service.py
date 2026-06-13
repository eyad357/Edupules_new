"""
EduGuard AI — Grading Service
backend/app/services/grading_service.py

Handles:
- Event validation & deduplication
- Auto-calculation engine (quiz_avg, attendance_rate, weighted_score)
- Audit logging
- Grade versioning (draft → reviewed → final)
- Excel multi-sheet export
"""

import json
import io
from datetime import datetime, date
from typing import List, Optional, Dict, Any, Tuple

from sqlalchemy.orm import Session
from sqlalchemy import and_

from app.models.models import AuditLog, User, Student
from app.models.grading_models import (
    TAGradeEvent, StudentGradeAggregate, StudentGradeVersion,
    CourseGradeWeights, GradeStage, TAEventType
)
from app.schemas.grading_schemas import (
    TAEventCreate, ProfessorReviewInput, AdminApprovalInput,
    CourseWeightsUpdate
)


# ── Audit Helper ──────────────────────────────────────────────────────────────

def _log(
    db: Session,
    user_id: int,
    action: str,
    entity_type: str,
    entity_id: int,
    old_val: Any = None,
    new_val: Any = None,
    student_name: Optional[str] = None,
):
    """Write a structured audit log entry."""
    new_dict = new_val if isinstance(new_val, dict) else {}
    if student_name:
        new_dict["student_name"] = student_name

    entry = AuditLog(
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        old_value=json.dumps(old_val) if old_val is not None else None,
        new_value=json.dumps(new_dict) if new_dict else json.dumps(new_val),
    )
    db.add(entry)


# ── Validation Layer ──────────────────────────────────────────────────────────

class ValidationError(Exception):
    def __init__(self, details: List[str]):
        self.details = details
        super().__init__("; ".join(details))


def _validate_event(db: Session, payload: TAEventCreate) -> None:
    """Strict validation before any event is persisted."""
    errors: List[str] = []

    if payload.event_type == TAEventType.QUIZ_SCORE:
        if payload.quiz_label is None:
            errors.append("quiz_label is required for quiz_score events")
        if payload.quiz_score is None:
            errors.append("quiz_score is required for quiz_score events")
        if payload.quiz_max is not None and payload.quiz_score is not None:
            if payload.quiz_score > payload.quiz_max:
                errors.append(f"quiz_score ({payload.quiz_score}) exceeds quiz_max ({payload.quiz_max})")
        if payload.quiz_score is not None and payload.quiz_score < 0:
            errors.append("quiz_score cannot be negative")

    elif payload.event_type == TAEventType.ATTENDANCE:
        if payload.attendance_status not in ("present", "absent"):
            errors.append("attendance_status must be 'present' or 'absent'")

    elif payload.event_type == TAEventType.PRACTICAL_SCORE:
        if payload.practical_label is None:
            errors.append("practical_label is required for practical_score events")
        if payload.practical_score is None:
            errors.append("practical_score is required for practical_score events")
        if payload.practical_max is not None and payload.practical_score is not None:
            if payload.practical_score > payload.practical_max:
                errors.append(
                    f"practical_score ({payload.practical_score}) exceeds max ({payload.practical_max})"
                )

    # Duplicate check
    existing = db.query(TAGradeEvent).filter(
        TAGradeEvent.student_id == payload.student_id,
        TAGradeEvent.course_id  == payload.course_id,
        TAGradeEvent.event_type == payload.event_type,
        TAGradeEvent.event_date == payload.event_date,
        TAGradeEvent.quiz_label == payload.quiz_label,
        TAGradeEvent.practical_label == payload.practical_label,
    ).first()
    if existing:
        errors.append(
            f"Duplicate event: {payload.event_type} for student {payload.student_id} "
            f"on {payload.event_date} already exists (event id={existing.id})"
        )

    if errors:
        raise ValidationError(errors)


# ── Calculation Engine ────────────────────────────────────────────────────────

def _recompute_aggregate(
    db: Session,
    student_id: int,
    course_id: int,
    weights: Optional[CourseGradeWeights] = None
) -> StudentGradeAggregate:
    """
    Recompute all aggregates from raw events for a student/course pair.
    Stores results in student_grade_aggregates (upsert).
    """
    if weights is None:
        weights = db.query(CourseGradeWeights).filter_by(course_id=course_id).first()

    att_weight  = float(weights.attendance_weight)  if weights else 10.0
    quiz_weight = float(weights.quiz_weight)         if weights else 30.0
    prac_weight = float(weights.practical_weight)    if weights else 40.0
    cw_weight   = float(weights.coursework_weight)   if weights else 20.0
    total_sess  = weights.total_sessions             if weights else 25

    events = db.query(TAGradeEvent).filter(
        TAGradeEvent.student_id == student_id,
        TAGradeEvent.course_id  == course_id,
    ).all()

    # Attendance
    attendance_events = [e for e in events if e.event_type == TAEventType.ATTENDANCE]
    attended = sum(1 for e in attendance_events if e.attendance_status == "present")
    total    = len(attendance_events) if attendance_events else 0
    att_rate = round((attended / total_sess) * 100, 2) if total_sess > 0 else 0.0

    # Quiz
    quiz_events = [e for e in events if e.event_type == TAEventType.QUIZ_SCORE]
    quiz_scores_data = []
    for e in quiz_events:
        score = float(e.quiz_score or 0)
        mx    = float(e.quiz_max or 100)
        quiz_scores_data.append({"label": e.quiz_label, "score": score, "max": mx})
    quiz_avg   = round(
        sum(q["score"] / q["max"] * 100 for q in quiz_scores_data) / len(quiz_scores_data), 2
    ) if quiz_scores_data else 0.0
    quiz_total = round(sum(q["score"] for q in quiz_scores_data), 2)

    # Practical
    prac_events = [e for e in events if e.event_type == TAEventType.PRACTICAL_SCORE]
    prac_scores_data = []
    for e in prac_events:
        score = float(e.practical_score or 0)
        mx    = float(e.practical_max or 100)
        prac_scores_data.append({"label": e.practical_label, "score": score, "max": mx})
    prac_total = round(sum(p["score"] for p in prac_scores_data), 2)
    prac_pct   = round(
        sum(p["score"] / p["max"] * 100 for p in prac_scores_data) / len(prac_scores_data), 2
    ) if prac_scores_data else 0.0

    # Weighted score (attendance + quiz + practical; coursework added by professor)
    weighted = round(
        (att_rate  * att_weight  / 100) +
        (quiz_avg  * quiz_weight / 100) +
        (prac_pct  * prac_weight / 100),
        2
    )
    weighted = min(weighted, 100.0)

    # Upsert aggregate
    agg = db.query(StudentGradeAggregate).filter_by(
        student_id=student_id, course_id=course_id
    ).first()
    if agg is None:
        agg = StudentGradeAggregate(student_id=student_id, course_id=course_id)
        db.add(agg)

    agg.total_sessions        = total_sess
    agg.attended_sessions     = attended
    agg.attendance_rate       = att_rate
    agg.quiz_scores_json      = quiz_scores_data
    agg.quiz_avg              = quiz_avg
    agg.quiz_total            = quiz_total
    agg.practical_scores_json = prac_scores_data
    agg.practical_score_total = prac_total
    agg.weighted_score        = weighted
    agg.last_computed_at      = datetime.utcnow()

    db.flush()
    return agg


# ── TA Event Service ──────────────────────────────────────────────────────────

def submit_ta_event(
    db: Session,
    ta_user_id: int,
    payload: TAEventCreate,
) -> TAGradeEvent:
    """
    Validate → Persist event → Recompute aggregate → Audit log.
    Raises ValidationError on any rule violation.
    """
    _validate_event(db, payload)

    event = TAGradeEvent(
        ta_user_id        = ta_user_id,
        student_id        = payload.student_id,
        course_id         = payload.course_id,
        event_type        = payload.event_type,
        event_date        = payload.event_date,
        attendance_status = payload.attendance_status,
        quiz_label        = payload.quiz_label,
        quiz_score        = payload.quiz_score,
        quiz_max          = payload.quiz_max,
        practical_label   = payload.practical_label,
        practical_score   = payload.practical_score,
        practical_max     = payload.practical_max,
        notes             = payload.notes,
    )
    db.add(event)
    db.flush()

    # Recompute
    _recompute_aggregate(db, payload.student_id, payload.course_id)

    # Resolve student name for audit
    student = db.query(Student).filter_by(id=payload.student_id).first()
    student_name = student.user.name if student and student.user else f"Student #{payload.student_id}"

    _log(
        db=db,
        user_id=ta_user_id,
        action=f"TA submitted {payload.event_type} event",
        entity_type="ta_grade_event",
        entity_id=event.id,
        new_val={
            "event_type": payload.event_type,
            "event_date": str(payload.event_date),
            "student_id": payload.student_id,
            "student_name": student_name,
            **({
                "attendance_status": payload.attendance_status
            } if payload.event_type == TAEventType.ATTENDANCE else {}),
            **({
                "quiz_label": payload.quiz_label,
                "quiz_score": float(payload.quiz_score) if payload.quiz_score else None,
                "quiz_max": float(payload.quiz_max) if payload.quiz_max else None,
            } if payload.event_type == TAEventType.QUIZ_SCORE else {}),
            **({
                "practical_label": payload.practical_label,
                "practical_score": float(payload.practical_score) if payload.practical_score else None,
            } if payload.event_type == TAEventType.PRACTICAL_SCORE else {}),
        },
        student_name=student_name,
    )

    db.commit()
    db.refresh(event)
    return event


def get_ta_events(
    db: Session,
    course_id: int,
    student_id: Optional[int] = None,
) -> List[TAGradeEvent]:
    q = db.query(TAGradeEvent).filter(TAGradeEvent.course_id == course_id)
    if student_id:
        q = q.filter(TAGradeEvent.student_id == student_id)
    return q.order_by(TAGradeEvent.created_at.desc()).all()


def get_course_aggregates(
    db: Session,
    course_id: int,
) -> List[StudentGradeAggregate]:
    return db.query(StudentGradeAggregate).filter_by(course_id=course_id).all()


# ── Draft Creation (TA → Professor) ──────────────────────────────────────────

def create_draft_versions(
    db: Session,
    ta_user_id: int,
    course_id: int,
) -> List[StudentGradeVersion]:
    """
    Snapshot current aggregates into grade_versions with stage=draft.
    Creates a new version for each student in the course.
    """
    aggregates = get_course_aggregates(db, course_id)
    versions = []

    for agg in aggregates:
        # Get latest draft version number
        last = db.query(StudentGradeVersion).filter(
            StudentGradeVersion.student_id == agg.student_id,
            StudentGradeVersion.course_id  == course_id,
        ).order_by(StudentGradeVersion.version_number.desc()).first()

        version_num = (last.version_number + 1) if last else 1

        snapshot = {
            "attendance_rate": float(agg.attendance_rate or 0),
            "quiz_avg": float(agg.quiz_avg or 0),
            "quiz_scores": agg.quiz_scores_json,
            "practical_total": float(agg.practical_score_total or 0),
            "practical_scores": agg.practical_scores_json,
            "weighted_score": float(agg.weighted_score or 0),
        }

        version = StudentGradeVersion(
            student_id      = agg.student_id,
            course_id       = course_id,
            stage           = GradeStage.DRAFT,
            version_number  = version_num,
            attendance_rate = agg.attendance_rate,
            quiz_avg        = agg.quiz_avg,
            practical_total = agg.practical_score_total,
            weighted_score  = agg.weighted_score,
            submitted_by_ta = ta_user_id,
            submitted_at    = datetime.utcnow(),
            snapshot_json   = snapshot,
        )
        db.add(version)
        db.flush()

        student = db.query(Student).filter_by(id=agg.student_id).first()
        student_name = student.user.name if student and student.user else f"Student #{agg.student_id}"

        _log(
            db=db, user_id=ta_user_id,
            action="TA created draft grade version",
            entity_type="grade_version",
            entity_id=version.id,
            new_val={"stage": "draft", "version": version_num, **snapshot},
            student_name=student_name,
        )
        versions.append(version)

    db.commit()
    return versions


# ── Professor Review ──────────────────────────────────────────────────────────

def professor_review(
    db: Session,
    professor_user_id: int,
    payload: ProfessorReviewInput,
) -> List[StudentGradeVersion]:
    """
    Professor adds bonus/coursework marks and advances stage to 'reviewed'.
    """
    updated = []
    for student_id in payload.student_ids:
        # Get latest draft version
        version = db.query(StudentGradeVersion).filter(
            StudentGradeVersion.student_id == student_id,
            StudentGradeVersion.course_id  == payload.course_id,
            StudentGradeVersion.stage      == GradeStage.DRAFT,
        ).order_by(StudentGradeVersion.version_number.desc()).first()

        if not version:
            continue  # Skip if no draft exists

        old_data = {
            "stage": version.stage,
            "bonus_marks": float(version.bonus_marks or 0),
            "coursework_marks": float(version.coursework_marks or 0),
            "final_grade": float(version.final_grade or 0),
        }

        # Compute final grade
        weights = db.query(CourseGradeWeights).filter_by(course_id=payload.course_id).first()
        cw_weight = float(weights.coursework_weight) if weights else 20.0
        weighted  = float(version.weighted_score or 0)
        cw_pct    = min((payload.coursework_marks / 100.0) * cw_weight, cw_weight)
        final     = min(weighted + cw_pct + payload.bonus_marks, 100.0)

        version.bonus_marks      = payload.bonus_marks
        version.coursework_marks = payload.coursework_marks
        version.professor_notes  = payload.professor_notes
        version.final_grade      = round(final, 2)
        version.stage            = GradeStage.REVIEWED
        version.reviewed_by_prof = professor_user_id
        version.reviewed_at      = datetime.utcnow()

        db.flush()

        student = db.query(Student).filter_by(id=student_id).first()
        student_name = student.user.name if student and student.user else f"Student #{student_id}"

        _log(
            db=db, user_id=professor_user_id,
            action="Professor reviewed grade — added bonus/coursework",
            entity_type="grade_version",
            entity_id=version.id,
            old_val=old_data,
            new_val={
                "stage": "reviewed",
                "bonus_marks": payload.bonus_marks,
                "coursework_marks": payload.coursework_marks,
                "final_grade": float(version.final_grade),
                "student_name": student_name,
            },
            student_name=student_name,
        )
        updated.append(version)

    db.commit()
    return updated


# ── Admin Final Approval ──────────────────────────────────────────────────────

def admin_approve(
    db: Session,
    admin_user_id: int,
    payload: AdminApprovalInput,
) -> List[StudentGradeVersion]:
    """
    Admin approves reviewed grades → stage becomes 'final'.
    """
    approved = []
    for student_id in payload.student_ids:
        version = db.query(StudentGradeVersion).filter(
            StudentGradeVersion.student_id == student_id,
            StudentGradeVersion.course_id  == payload.course_id,
            StudentGradeVersion.stage      == GradeStage.REVIEWED,
        ).order_by(StudentGradeVersion.version_number.desc()).first()

        if not version:
            continue

        old_stage = version.stage

        version.stage            = GradeStage.FINAL if payload.approved else GradeStage.DRAFT
        version.approved_by_admin = admin_user_id
        version.approved_at      = datetime.utcnow()

        db.flush()

        student = db.query(Student).filter_by(id=student_id).first()
        student_name = student.user.name if student and student.user else f"Student #{student_id}"

        action = "Admin approved final grade" if payload.approved else "Admin rejected — returned to draft"
        _log(
            db=db, user_id=admin_user_id,
            action=action,
            entity_type="grade_version",
            entity_id=version.id,
            old_val={"stage": old_stage},
            new_val={"stage": version.stage, "final_grade": float(version.final_grade or 0), "student_name": student_name},
            student_name=student_name,
        )
        approved.append(version)

    db.commit()
    return approved


# ── Grade Rollback ────────────────────────────────────────────────────────────

def rollback_to_version(
    db: Session,
    actor_user_id: int,
    version_id: int,
) -> StudentGradeVersion:
    """Roll back by marking a previous version as the active draft."""
    target = db.query(StudentGradeVersion).filter_by(id=version_id).first()
    if not target:
        raise ValueError(f"Version {version_id} not found")

    # Create a new draft from the target snapshot
    new_version = StudentGradeVersion(
        student_id      = target.student_id,
        course_id       = target.course_id,
        stage           = GradeStage.DRAFT,
        version_number  = target.version_number + 1,
        attendance_rate = target.attendance_rate,
        quiz_avg        = target.quiz_avg,
        practical_total = target.practical_total,
        weighted_score  = target.weighted_score,
        bonus_marks     = 0,
        coursework_marks= 0,
        submitted_by_ta = actor_user_id,
        submitted_at    = datetime.utcnow(),
        snapshot_json   = target.snapshot_json,
    )
    db.add(new_version)
    db.flush()

    _log(
        db=db, user_id=actor_user_id,
        action=f"Rollback: new draft from version {version_id}",
        entity_type="grade_version",
        entity_id=new_version.id,
        old_val={"rolled_back_from": version_id},
        new_val={"new_version_id": new_version.id, "stage": "draft"},
    )
    db.commit()
    return new_version


# ── Weights Update ────────────────────────────────────────────────────────────

def update_course_weights(
    db: Session,
    professor_user_id: int,
    course_id: int,
    payload: CourseWeightsUpdate,
) -> CourseGradeWeights:
    weights = db.query(CourseGradeWeights).filter_by(course_id=course_id).first()
    old_data = None

    if weights:
        old_data = {k: float(getattr(weights, k)) for k in [
            "attendance_weight", "quiz_weight", "practical_weight",
            "coursework_weight", "max_quiz_score", "max_practical", "total_sessions"
        ]}
    else:
        weights = CourseGradeWeights(course_id=course_id)
        db.add(weights)

    weights.attendance_weight = payload.attendance_weight
    weights.quiz_weight       = payload.quiz_weight
    weights.practical_weight  = payload.practical_weight
    weights.coursework_weight = payload.coursework_weight
    weights.max_quiz_score    = payload.max_quiz_score
    weights.max_practical     = payload.max_practical
    weights.total_sessions    = payload.total_sessions
    weights.updated_by        = professor_user_id
    weights.updated_at        = datetime.utcnow()
    db.flush()

    _log(
        db=db, user_id=professor_user_id,
        action="Professor updated grade weight formula",
        entity_type="grade_aggregate",
        entity_id=course_id,
        old_val=old_data,
        new_val=payload.dict(),
    )

    # Recompute all aggregates with new weights
    aggs = db.query(StudentGradeAggregate).filter_by(course_id=course_id).all()
    for agg in aggs:
        _recompute_aggregate(db, agg.student_id, course_id, weights)

    db.commit()
    db.refresh(weights)
    return weights


# ── Audit Trail ──────────────────────────────────────────────────────────────

def get_grading_audit_trail(
    db: Session,
    course_id: Optional[int] = None,
    student_id: Optional[int] = None,
    limit: int = 100,
) -> List[Dict[str, Any]]:
    """Return structured audit log for grading actions."""
    from app.models.models import AuditLog, User as UserModel
    q = (
        db.query(AuditLog, UserModel.name, UserModel.role)
        .join(UserModel, AuditLog.user_id == UserModel.id)
        .filter(AuditLog.entity_type.in_(["ta_grade_event", "grade_version", "grade_aggregate"]))
    )
    results = q.order_by(AuditLog.timestamp.desc()).limit(limit).all()
    out = []
    for log, actor_name, actor_role in results:
        new_val = {}
        try:
            new_val = json.loads(log.new_value) if log.new_value else {}
        except Exception:
            pass
        out.append({
            "id": log.id,
            "timestamp": log.timestamp.isoformat() if log.timestamp else None,
            "actor_name": actor_name,
            "actor_role": actor_role,
            "action": log.action,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "old_value": log.old_value,
            "new_value": log.new_value,
            "student_name": new_val.get("student_name"),
        })
    return out


# ── Excel Export ──────────────────────────────────────────────────────────────

def generate_excel_export(
    db: Session,
    course_id: int,
    stage: Optional[str] = None,
) -> bytes:
    """
    Generate multi-sheet Excel file:
    - Students Summary
    - Attendance Details
    - Quiz Breakdown
    - Practical Scores
    - Final Grades (Professor Approved)
    """
    try:
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
        from openpyxl.utils import get_column_letter
    except ImportError:
        raise RuntimeError("openpyxl is required for Excel export: pip install openpyxl")

    wb = openpyxl.Workbook()

    # Colors
    HEADER_FILL  = PatternFill(start_color="DC2626", end_color="DC2626", fill_type="solid")
    ALT_FILL     = PatternFill(start_color="FEF2F2", end_color="FEF2F2", fill_type="solid")
    HEADER_FONT  = Font(bold=True, color="FFFFFF", name="Calibri", size=11)
    BODY_FONT    = Font(name="Calibri", size=10)
    CENTER       = Alignment(horizontal="center", vertical="center")
    THIN_BORDER  = Border(
        left=Side(style="thin", color="E5E7EB"),
        right=Side(style="thin", color="E5E7EB"),
        top=Side(style="thin", color="E5E7EB"),
        bottom=Side(style="thin", color="E5E7EB"),
    )

    def _header_row(ws, headers, row=1):
        for col, h in enumerate(headers, 1):
            cell = ws.cell(row=row, column=col, value=h)
            cell.font    = HEADER_FONT
            cell.fill    = HEADER_FILL
            cell.alignment = CENTER
            cell.border  = THIN_BORDER
            ws.column_dimensions[get_column_letter(col)].width = max(15, len(str(h)) + 4)

    def _body_row(ws, values, row, alt=False):
        fill = ALT_FILL if alt else None
        for col, v in enumerate(values, 1):
            cell = ws.cell(row=row, column=col, value=v)
            cell.font = BODY_FONT
            cell.border = THIN_BORDER
            cell.alignment = Alignment(vertical="center")
            if fill:
                cell.fill = fill

    # ── Get data ──────────────────────────────────────────────────────────────
    aggregates = db.query(StudentGradeAggregate).filter_by(course_id=course_id).all()
    versions_q = db.query(StudentGradeVersion).filter(StudentGradeVersion.course_id == course_id)
    if stage:
        versions_q = versions_q.filter(StudentGradeVersion.stage == stage)
    versions = {v.student_id: v for v in versions_q.order_by(StudentGradeVersion.version_number.desc()).all()}

    events = db.query(TAGradeEvent).filter_by(course_id=course_id).all()

    def _student_name(sid):
        s = db.query(Student).filter_by(id=sid).first()
        return s.user.name if s and s.user else f"Student #{sid}"

    # ── Sheet 1: Students Summary ─────────────────────────────────────────────
    ws1 = wb.active
    ws1.title = "Students Summary"
    ws1.row_dimensions[1].height = 22
    _header_row(ws1, ["Student ID", "Name", "Attendance %", "Quiz Avg", "Practical Total", "Weighted Score", "Stage", "Final Grade"])
    for i, agg in enumerate(aggregates, 2):
        v = versions.get(agg.student_id)
        _body_row(ws1, [
            agg.student_id,
            _student_name(agg.student_id),
            float(agg.attendance_rate or 0),
            float(agg.quiz_avg or 0),
            float(agg.practical_score_total or 0),
            float(agg.weighted_score or 0),
            v.stage if v else "No submission",
            float(v.final_grade or 0) if v else "—",
        ], row=i, alt=i % 2 == 0)

    # ── Sheet 2: Attendance Details ───────────────────────────────────────────
    ws2 = wb.create_sheet("Attendance Details")
    att_events = [e for e in events if e.event_type == TAEventType.ATTENDANCE]
    _header_row(ws2, ["Student ID", "Name", "Date", "Status", "TA User ID"])
    for i, e in enumerate(att_events, 2):
        _body_row(ws2, [
            e.student_id,
            _student_name(e.student_id),
            str(e.event_date),
            e.attendance_status or "—",
            e.ta_user_id,
        ], row=i, alt=i % 2 == 0)

    # ── Sheet 3: Quiz Breakdown ───────────────────────────────────────────────
    ws3 = wb.create_sheet("Quiz Breakdown")
    quiz_events = [e for e in events if e.event_type == TAEventType.QUIZ_SCORE]
    _header_row(ws3, ["Student ID", "Name", "Quiz Label", "Score", "Max", "Percentage", "Date"])
    for i, e in enumerate(quiz_events, 2):
        pct = round((float(e.quiz_score or 0) / float(e.quiz_max or 100)) * 100, 1) if e.quiz_max else 0
        _body_row(ws3, [
            e.student_id,
            _student_name(e.student_id),
            e.quiz_label or "—",
            float(e.quiz_score or 0),
            float(e.quiz_max or 0),
            f"{pct}%",
            str(e.event_date),
        ], row=i, alt=i % 2 == 0)

    # ── Sheet 4: Practical Scores ─────────────────────────────────────────────
    ws4 = wb.create_sheet("Practical Scores")
    prac_events = [e for e in events if e.event_type == TAEventType.PRACTICAL_SCORE]
    _header_row(ws4, ["Student ID", "Name", "Practical Label", "Score", "Max", "Percentage", "Date"])
    for i, e in enumerate(prac_events, 2):
        pct = round((float(e.practical_score or 0) / float(e.practical_max or 100)) * 100, 1) if e.practical_max else 0
        _body_row(ws4, [
            e.student_id,
            _student_name(e.student_id),
            e.practical_label or "—",
            float(e.practical_score or 0),
            float(e.practical_max or 0),
            f"{pct}%",
            str(e.event_date),
        ], row=i, alt=i % 2 == 0)

    # ── Sheet 5: Final Grades (Professor Approved) ────────────────────────────
    ws5 = wb.create_sheet("Final Grades")
    final_versions = [v for v in versions.values() if v.stage in (GradeStage.REVIEWED, GradeStage.FINAL)]
    _header_row(ws5, [
        "Student ID", "Name", "Attendance %", "Quiz Avg", "Practical",
        "Weighted", "Bonus", "Coursework", "Final Grade", "Stage",
        "Professor Notes", "Reviewed At"
    ])
    for i, v in enumerate(final_versions, 2):
        _body_row(ws5, [
            v.student_id,
            _student_name(v.student_id),
            float(v.attendance_rate or 0),
            float(v.quiz_avg or 0),
            float(v.practical_total or 0),
            float(v.weighted_score or 0),
            float(v.bonus_marks or 0),
            float(v.coursework_marks or 0),
            float(v.final_grade or 0),
            v.stage,
            v.professor_notes or "—",
            v.reviewed_at.strftime("%Y-%m-%d %H:%M") if v.reviewed_at else "—",
        ], row=i, alt=i % 2 == 0)

    # ── Save ──────────────────────────────────────────────────────────────────
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
