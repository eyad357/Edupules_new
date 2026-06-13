// ─────────────────────────────────────────────────────────────────────────────
// APPEND to frontend/src/types/index.ts
// Grading Workflow type extensions — do NOT replace existing types
// ─────────────────────────────────────────────────────────────────────────────

// ── Grade Lifecycle ────────────────────────────────────────────────────────────
export type GradeStage = 'draft' | 'reviewed' | 'final';

export type TAEventType = 'attendance' | 'quiz_score' | 'practical_score';

// ── TA Events ─────────────────────────────────────────────────────────────────
export interface TAGradeEvent {
  id:                number;
  ta_user_id:        number;
  student_id:        number;
  course_id:         number;
  event_type:        TAEventType;
  event_date:        string;
  attendance_status?: 'present' | 'absent';
  quiz_label?:       string;
  quiz_score?:       number;
  quiz_max?:         number;
  practical_label?:  string;
  practical_score?:  number;
  practical_max?:    number;
  notes?:            string;
  created_at:        string;
  student_name?:     string;
}

// ── Computed Aggregates ───────────────────────────────────────────────────────
export interface QuizScoreItem {
  label: string;
  score: number;
  max:   number;
}

export interface PracticalScoreItem {
  label: string;
  score: number;
  max:   number;
}

export interface StudentGradeAggregate {
  student_id:            number;
  course_id:             number;
  student_name:          string | null;
  student_number:        string | null;
  total_sessions:        number;
  attended_sessions:     number;
  attendance_rate:       number;
  quiz_scores:           QuizScoreItem[];
  quiz_avg:              number;
  quiz_total:            number;
  practical_scores:      PracticalScoreItem[];
  practical_score_total: number;
  weighted_score:        number;
  last_computed_at:      string | null;
  current_stage:         GradeStage | null;
}

// ── Grade Versions ────────────────────────────────────────────────────────────
export interface GradeVersion {
  id:               number;
  student_id:       number;
  course_id:        number;
  student_name:     string | null;
  stage:            GradeStage;
  version_number:   number;
  attendance_rate:  number | null;
  quiz_avg:         number | null;
  practical_total:  number | null;
  weighted_score:   number | null;
  bonus_marks:      number | null;
  coursework_marks: number | null;
  professor_notes:  string | null;
  final_grade:      number | null;
  submitted_at:     string | null;
  reviewed_at:      string | null;
  approved_at:      string | null;
  created_at:       string;
}

// ── Course Weights ─────────────────────────────────────────────────────────────
export interface CourseGradeWeights {
  course_id:         number;
  attendance_weight: number;
  quiz_weight:       number;
  practical_weight:  number;
  coursework_weight: number;
  max_quiz_score:    number;
  max_practical:     number;
  total_sessions:    number;
}

// ── Grading Audit ─────────────────────────────────────────────────────────────
export interface GradingAuditEntry {
  id:           number;
  timestamp:    string;
  actor_name:   string;
  actor_role:   string;
  action:       string;
  entity_type:  string;
  entity_id:    number | null;
  old_value:    string | null;
  new_value:    string | null;
  student_name: string | null;
}
