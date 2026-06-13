from datetime import datetime

from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    ForeignKey,
    Text
)
from sqlalchemy.orm import relationship

from app.db.database import Base


class QuizSession(Base):
    __tablename__ = "quiz_sessions"

    id = Column(Integer, primary_key=True, index=True)

    quiz_id = Column(Integer, ForeignKey("quizzes.id"), nullable=False)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)

    browser_info = Column(Text, nullable=True)
    ip_address = Column(String(255), nullable=True)

    status = Column(String(50), default="active")

    violation_count = Column(Integer, default=0)

    fullscreen_exits = Column(Integer, default=0)
    focus_losses = Column(Integer, default=0)
    tab_switches = Column(Integer, default=0)
    copy_attempts = Column(Integer, default=0)
    paste_attempts = Column(Integer, default=0)
    right_clicks = Column(Integer, default=0)
    devtools_attempts = Column(Integer, default=0)

    started_at = Column(DateTime, default=datetime.utcnow)
    ended_at = Column(DateTime, nullable=True)

    final_reason = Column(Text, nullable=True)

    quiz = relationship("Quiz")
    student = relationship("Student")


class QuizViolation(Base):
    __tablename__ = "quiz_violations"

    id = Column(Integer, primary_key=True, index=True)

    quiz_id = Column(Integer, ForeignKey("quizzes.id"), nullable=False)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False)

    violation_type = Column(String(100), nullable=False)
    severity = Column(String(50), nullable=False)

    violation_count = Column(Integer, default=1)

    metadata_json = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    quiz = relationship("Quiz")
    student = relationship("Student")