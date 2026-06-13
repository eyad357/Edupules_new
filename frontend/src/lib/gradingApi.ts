// src/lib/gradingApi.ts
// API client for the Grading Workflow endpoints

const BASE = '/api/grading';

// ── Types ─────────────────────────────────────────────────────────────────────

export type TAEventType = 'attendance' | 'quiz_score' | 'practical_score';
export type GradeStage  = 'draft' | 'reviewed' | 'final';

export interface TAEventCreate {
  student_id:         number;
  course_id:          number;
  event_type:         TAEventType;
  event_date:         string;          // 'YYYY-MM-DD'
  attendance_status?: 'present' | 'absent';
  quiz_label?:        string;
  quiz_score?:        number;
  quiz_max?:          number;
  practical_label?:   string;
  practical_score?:   number;
  practical_max?:     number;
  notes?:             string;
}

export interface TAEventResponse extends TAEventCreate {
  id:           number;
  ta_user_id:   number;
  created_at:   string;
  student_name: string | null;
}

export interface QuizScoreItem     { label: string; score: number; max: number; }
export interface PracticalScoreItem { label: string; score: number; max: number; }

export interface GradeAggregateResponse {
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
  current_stage:         string | null;
}

export interface GradeVersionResponse {
  id:               number;
  student_id:       number;
  course_id:        number;
  student_name:     string | null;
  stage:            string;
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

export interface ProfessorReviewInput {
  student_ids:       number[];
  course_id:         number;
  bonus_marks:       number;
  coursework_marks:  number;
  professor_notes?:  string;
}

export interface AdminApprovalInput {
  student_ids: number[];
  course_id:   number;
  approved:    boolean;
  admin_notes?: string;
}

export interface CourseWeightsUpdate {
  attendance_weight:  number;
  quiz_weight:        number;
  practical_weight:   number;
  coursework_weight:  number;
  max_quiz_score:     number;
  max_practical:      number;
  total_sessions:     number;
}

export interface CourseWeightsResponse extends CourseWeightsUpdate {
  course_id: number;
}

export interface AuditEntry {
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

export interface ValidationErrorResponse {
  error:   string;
  details: string[];
}

// ── Helper ────────────────────────────────────────────────────────────────────

async function _fetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = localStorage.getItem('token');
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail = body?.detail;
    if (typeof detail === 'object' && detail?.details) {
      throw new GradingValidationError(detail.error, detail.details);
    }
    throw new Error(
      typeof detail === 'string' ? detail : `HTTP ${res.status}: ${res.statusText}`
    );
  }
  return res.json() as Promise<T>;
}

export class GradingValidationError extends Error {
  details: string[];
  constructor(message: string, details: string[]) {
    super(message);
    this.details = details;
  }
}

// ── API Methods ───────────────────────────────────────────────────────────────

export const GradingAPI = {
  // TA: submit a single event
  submitEvent: (payload: TAEventCreate) =>
    _fetch<{ success: boolean; event_id: number; message: string }>(
      '/events',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // Get events for a course
  getEvents: (courseId: number, studentId?: number) => {
    const qs = studentId ? `?student_id=${studentId}` : '';
    return _fetch<TAEventResponse[]>(`/events/${courseId}${qs}`);
  },

  // Get computed aggregates for a course
  getAggregates: (courseId: number) =>
    _fetch<GradeAggregateResponse[]>(`/aggregates/${courseId}`),

  // TA: snapshot aggregates → draft grade versions
  submitDraft: (courseId: number) =>
    _fetch<{ success: boolean; versions_created: number; message: string }>(
      `/submit-draft/${courseId}`,
      { method: 'POST' }
    ),

  // Get grade versions for a course
  getVersions: (courseId: number, stage?: string, studentId?: number) => {
    const params = new URLSearchParams();
    if (stage)     params.set('stage', stage);
    if (studentId) params.set('student_id', String(studentId));
    const qs = params.toString() ? `?${params}` : '';
    return _fetch<GradeVersionResponse[]>(`/versions/${courseId}${qs}`);
  },

  // Professor: review and add bonus/coursework
  reviewGrades: (payload: ProfessorReviewInput) =>
    _fetch<{ success: boolean; reviewed_count: number; message: string }>(
      '/review',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // Admin: final approval
  approveGrades: (payload: AdminApprovalInput) =>
    _fetch<{ success: boolean; count: number; message: string }>(
      '/approve',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // Rollback to a previous version
  rollback: (versionId: number) =>
    _fetch<{ success: boolean; new_version_id: number; message: string }>(
      `/rollback/${versionId}`,
      { method: 'POST' }
    ),

  // Audit trail
  getAuditTrail: (courseId?: number, studentId?: number, limit = 100) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (courseId)  params.set('course_id',  String(courseId));
    if (studentId) params.set('student_id', String(studentId));
    return _fetch<{ count: number; logs: AuditEntry[] }>(`/audit?${params}`);
  },

  // Course grade weights
  getWeights: (courseId: number) =>
    _fetch<CourseWeightsResponse>(`/weights/${courseId}`),

  updateWeights: (courseId: number, payload: CourseWeightsUpdate) =>
    _fetch<CourseWeightsResponse>(
      `/weights/${courseId}`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // Excel export (triggers browser download)
  downloadExcel: async (courseId: number, stage?: string) => {
    const token = localStorage.getItem('token');
    const qs    = stage ? `?stage=${stage}` : '';
    const res   = await fetch(`${BASE}/export/${courseId}${qs}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error(`Export failed: ${res.statusText}`);
    const blob     = await res.blob();
    const url      = URL.createObjectURL(blob);
    const a        = document.createElement('a');
    a.href         = url;
    a.download     = `grades_course_${courseId}${stage ? `_${stage}` : ''}.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};
