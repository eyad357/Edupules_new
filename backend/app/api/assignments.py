"""
backend/app/api/assignments.py
─────────────────────────────────────────────────────────────
Assignment Management API — EduGuard v1.0

TA endpoints  (role = 'ta'):
  POST   /                       — create assignment (with optional file)
  GET    /                       — list assignments (optionally filter by course)
  GET    /{id}                   — get assignment detail
  PUT    /{id}                   — edit assignment metadata
  DELETE /{id}                   — delete assignment (+ file)
  GET    /{id}/submissions       — list all student submissions for an assignment

Student endpoints (role = 'student'):
  GET    /student/me             — list assignments with my submission status
  POST   /{id}/submit            — upload / replace submission
  GET    /{id}/submission        — get my submission for an assignment

File handling:
  - Uploaded files are stored under  UPLOAD_ROOT/assignments/ and
    UPLOAD_ROOT/submissions/
  - File names are sanitised and prefixed with a timestamp to avoid collisions.
  - Allowed MIME types: application/pdf  (others can be added)
  - Max file size: 20 MB (enforced by backend via content-length header check)
"""

import os
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from fastapi import (
    APIRouter, Depends, HTTPException, UploadFile, File, Form, status
)
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.models import (
    Assignment, AssignmentSubmission, Student, Course, SubmissionStatus
)
from app.api.auth import get_current_user
from app.models.models import User

router = APIRouter()

# ── Config ────────────────────────────────────────────────────────────────────
UPLOAD_ROOT       = Path(os.getenv("UPLOAD_ROOT", "./uploads"))
ASSIGNMENT_DIR    = UPLOAD_ROOT / "assignments"
SUBMISSION_DIR    = UPLOAD_ROOT / "submissions"
ALLOWED_MIMETYPES = {"application/pdf"}
MAX_FILE_BYTES    = 20 * 1024 * 1024   # 20 MB

ASSIGNMENT_DIR.mkdir(parents=True, exist_ok=True)
SUBMISSION_DIR.mkdir(parents=True, exist_ok=True)


# ── Helpers ───────────────────────────────────────────────────────────────────
def _require_ta(user: User = Depends(get_current_user)) -> User:
    role = user.role.value if hasattr(user.role, "value") else str(user.role)
    if role not in ("ta", "admin", "professor"):
        raise HTTPException(status_code=403, detail="TA access required")
    return user


def _require_student(user: User = Depends(get_current_user)) -> User:
    role = user.role.value if hasattr(user.role, "value") else str(user.role)
    if role != "student":
        raise HTTPException(status_code=403, detail="Student access required")
    return user


def _save_upload(upload: UploadFile, dest_dir: Path) -> str:
    """Validate and persist an uploaded file; return the relative file path."""
    if upload.content_type not in ALLOWED_MIMETYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{upload.content_type}'. Only PDF is allowed."
        )
    # Read and size-check
    data = upload.file.read()
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(status_code=400,
                            detail="File exceeds 20 MB limit.")
    # Sanitise filename: keep extension, generate unique name
    original_ext = Path(upload.filename or "file").suffix.lower() or ".pdf"
    safe_name    = f"{datetime.now(tz=timezone.utc).strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:8]}{original_ext}"
    dest_path    = dest_dir / safe_name
    dest_path.write_bytes(data)
    return str(dest_dir.name / Path(safe_name))   # e.g. "assignments/20250613_abc.pdf"


def _delete_file(relative_path: Optional[str]) -> None:
    """Best-effort file deletion."""
    if not relative_path:
        return
    full_path = UPLOAD_ROOT / relative_path
    try:
        full_path.unlink(missing_ok=True)
    except Exception:
        pass


def _assignment_response(a: Assignment, submission: Optional[AssignmentSubmission] = None) -> dict:
    """Serialize an Assignment ORM object to a response dict."""
    sub = None
    if submission:
        sub = {
            "id":              submission.id,
            "submission_file": submission.submission_file,
            "submitted_at":    submission.submitted_at.isoformat() if submission.submitted_at else None,
            "status":          submission.status.value if hasattr(submission.status, "value") else submission.status,
            "grade":           submission.grade,
            "feedback":        submission.feedback,
        }
    return {
        "id":          a.id,
        "title":       a.title,
        "description": a.description,
        "file_path":   a.file_path,
        "uploaded_by": a.uploaded_by,
        "uploader_name": a.uploader.name if a.uploader else None,
        "course_id":   a.course_id,
        "course_name": a.course.name if a.course else None,
        "due_date":    a.due_date.isoformat() if a.due_date else None,
        "created_at":  a.created_at.isoformat() if a.created_at else None,
        "updated_at":  a.updated_at.isoformat() if a.updated_at else None,
        "submission_count": len(a.submissions),
        "my_submission": sub,
    }


# ════════════════════════════════════════════════════════════════════════════════
#  TA ENDPOINTS
# ════════════════════════════════════════════════════════════════════════════════

@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_assignment(
    title:       str                    = Form(...),
    description: Optional[str]          = Form(None),
    due_date:    Optional[str]          = Form(None),
    course_id:   Optional[int]          = Form(None),
    file:        Optional[UploadFile]   = File(None),
    current_user: User                  = Depends(_require_ta),
    db:           Session               = Depends(get_db),
):
    """TA creates a new assignment, optionally attaching a PDF."""
    file_path = None
    if file and file.filename:
        file_path = _save_upload(file, ASSIGNMENT_DIR)

    due_dt = None
    if due_date:
        try:
            due_dt = datetime.fromisoformat(due_date)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid due_date format. Use ISO 8601.")

    assignment = Assignment(
        title       = title.strip(),
        description = description,
        file_path   = file_path,
        uploaded_by = current_user.id,
        course_id   = course_id,
        due_date    = due_dt,
    )
    db.add(assignment)
    db.commit()
    db.refresh(assignment)
    return _assignment_response(assignment)


@router.get("/")
def list_assignments(
    course_id:    Optional[int] = None,
    db:           Session       = Depends(get_db),
    current_user: User          = Depends(get_current_user),
):
    """List all assignments. Optionally filter by course_id."""
    q = db.query(Assignment)
    if course_id:
        q = q.filter(Assignment.course_id == course_id)
    assignments = q.order_by(Assignment.created_at.desc()).all()
    return [_assignment_response(a) for a in assignments]


@router.get("/student/me")
def list_assignments_for_student(
    db:           Session = Depends(get_db),
    current_user: User    = Depends(_require_student),
):
    """
    Student view: returns all assignments plus the student's own submission status.
    Automatically computes 'late' if due_date has passed and not submitted.
    """
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    assignments = db.query(Assignment).order_by(Assignment.due_date.asc()).all()
    now = datetime.now(tz=timezone.utc)
    result = []
    for a in assignments:
        sub = db.query(AssignmentSubmission).filter(
            AssignmentSubmission.assignment_id == a.id,
            AssignmentSubmission.student_id    == student.id,
        ).first()
        # Determine effective status for display
        if sub is None:
            effective_status = "late" if (a.due_date and a.due_date < now) else "not_submitted"
        else:
            effective_status = sub.status.value if hasattr(sub.status, "value") else str(sub.status)
        row = _assignment_response(a, sub)
        row["effective_status"] = effective_status
        result.append(row)
    return result


@router.get("/{assignment_id}")
def get_assignment(
    assignment_id: int,
    db:            Session = Depends(get_db),
    _:             User    = Depends(get_current_user),
):
    a = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found")
    return _assignment_response(a)


@router.put("/{assignment_id}")
async def update_assignment(
    assignment_id: int,
    title:         Optional[str]        = Form(None),
    description:   Optional[str]        = Form(None),
    due_date:      Optional[str]        = Form(None),
    course_id:     Optional[int]        = Form(None),
    file:          Optional[UploadFile] = File(None),
    current_user:  User                 = Depends(_require_ta),
    db:            Session              = Depends(get_db),
):
    """TA edits assignment metadata and optionally replaces the file."""
    a = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found")

    if title:
        a.title = title.strip()
    if description is not None:
        a.description = description
    if course_id is not None:
        a.course_id = course_id
    if due_date is not None:
        try:
            a.due_date = datetime.fromisoformat(due_date)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid due_date format.")
    if file and file.filename:
        _delete_file(a.file_path)           # remove old file
        a.file_path = _save_upload(file, ASSIGNMENT_DIR)

    db.commit()
    db.refresh(a)
    return _assignment_response(a)


@router.delete("/{assignment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_assignment(
    assignment_id: int,
    current_user:  User    = Depends(_require_ta),
    db:            Session = Depends(get_db),
):
    """TA deletes an assignment and its file."""
    a = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found")
    _delete_file(a.file_path)
    db.delete(a)
    db.commit()


@router.get("/{assignment_id}/submissions")
def get_assignment_submissions(
    assignment_id: int,
    db:            Session = Depends(get_db),
    _:             User    = Depends(_require_ta),
):
    """TA views all student submissions for an assignment."""
    a = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found")

    subs = db.query(AssignmentSubmission).filter(
        AssignmentSubmission.assignment_id == assignment_id
    ).all()
    return [
        {
            "id":              s.id,
            "student_id":      s.student_id,
            "student_name":    s.student.user.name if s.student and s.student.user else None,
            "student_number":  s.student.student_number if s.student else None,
            "submission_file": s.submission_file,
            "submitted_at":    s.submitted_at.isoformat() if s.submitted_at else None,
            "status":          s.status.value if hasattr(s.status, "value") else s.status,
            "grade":           s.grade,
            "feedback":        s.feedback,
        }
        for s in subs
    ]


@router.put("/{assignment_id}/submissions/{submission_id}/grade")
def grade_submission(
    assignment_id:  int,
    submission_id:  int,
    grade:          float        = Form(...),
    feedback:       Optional[str] = Form(None),
    current_user:   User          = Depends(_require_ta),
    db:             Session       = Depends(get_db),
):
    """TA grades a student submission."""
    sub = db.query(AssignmentSubmission).filter(
        AssignmentSubmission.id            == submission_id,
        AssignmentSubmission.assignment_id == assignment_id,
    ).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Submission not found")
    sub.grade    = grade
    sub.feedback = feedback
    sub.status   = SubmissionStatus.REVIEWED
    db.commit()
    db.refresh(sub)
    return {
        "id":       sub.id,
        "grade":    sub.grade,
        "feedback": sub.feedback,
        "status":   sub.status.value,
    }


# ════════════════════════════════════════════════════════════════════════════════
#  STUDENT ENDPOINTS
# ════════════════════════════════════════════════════════════════════════════════

@router.post("/{assignment_id}/submit", status_code=status.HTTP_201_CREATED)
async def submit_assignment(
    assignment_id: int,
    file:          UploadFile = File(...),
    current_user:  User       = Depends(_require_student),
    db:            Session    = Depends(get_db),
):
    """Student submits (or re-submits) their solution for an assignment."""
    a = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Assignment not found")

    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    # Determine late status
    now = datetime.now(tz=timezone.utc)
    is_late = a.due_date is not None and a.due_date < now

    # Save the file
    file_path = _save_upload(file, SUBMISSION_DIR)

    # Upsert: update if already submitted
    existing = db.query(AssignmentSubmission).filter(
        AssignmentSubmission.assignment_id == assignment_id,
        AssignmentSubmission.student_id    == student.id,
    ).first()

    if existing:
        _delete_file(existing.submission_file)   # remove old submission file
        existing.submission_file = file_path
        existing.submitted_at    = now
        existing.status          = SubmissionStatus.LATE if is_late else SubmissionStatus.SUBMITTED
        db.commit()
        db.refresh(existing)
        return {
            "id":              existing.id,
            "assignment_id":   assignment_id,
            "submission_file": existing.submission_file,
            "submitted_at":    existing.submitted_at.isoformat(),
            "status":          existing.status.value,
        }
    else:
        sub = AssignmentSubmission(
            assignment_id   = assignment_id,
            student_id      = student.id,
            submission_file = file_path,
            submitted_at    = now,
            status          = SubmissionStatus.LATE if is_late else SubmissionStatus.SUBMITTED,
        )
        db.add(sub)
        db.commit()
        db.refresh(sub)
        return {
            "id":              sub.id,
            "assignment_id":   assignment_id,
            "submission_file": sub.submission_file,
            "submitted_at":    sub.submitted_at.isoformat(),
            "status":          sub.status.value,
        }


@router.get("/{assignment_id}/submission")
def get_my_submission(
    assignment_id: int,
    current_user:  User    = Depends(_require_student),
    db:            Session = Depends(get_db),
):
    """Student retrieves their own submission for an assignment."""
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    sub = db.query(AssignmentSubmission).filter(
        AssignmentSubmission.assignment_id == assignment_id,
        AssignmentSubmission.student_id    == student.id,
    ).first()
    if not sub:
        return {"submitted": False}

    return {
        "submitted":       True,
        "id":              sub.id,
        "submission_file": sub.submission_file,
        "submitted_at":    sub.submitted_at.isoformat() if sub.submitted_at else None,
        "status":          sub.status.value if hasattr(sub.status, "value") else sub.status,
        "grade":           sub.grade,
        "feedback":        sub.feedback,
    }


# ── File download (serves assignment PDF or submission PDF) ───────────────────
@router.get("/download/{file_type}/{filename}")
def download_file(
    file_type: str,
    filename:  str,
    _:         User = Depends(get_current_user),
):
    """
    Secure file download.
    file_type must be 'assignments' or 'submissions'.
    """
    if file_type not in ("assignments", "submissions"):
        raise HTTPException(status_code=400, detail="Invalid file type.")
    path = UPLOAD_ROOT / file_type / filename
    if not path.exists() or not path.is_file():
        raise HTTPException(status_code=404, detail="File not found.")
    return FileResponse(
        path=str(path),
        media_type="application/pdf",
        filename=filename,
    )
