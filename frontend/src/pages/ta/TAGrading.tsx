// src/pages/ta/TAGrading.tsx
// Event-driven TA grading — fully connected to /api/grading backend

import { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2, XCircle, ClipboardList, BarChart2,
  Send, ChevronDown, ChevronUp, AlertCircle, Clock,
  Users, Star, Activity, Download, Loader2, RefreshCw,
} from 'lucide-react';
import { Card }        from '../../components/ui/Card';
import { Badge }       from '../../components/ui/Badge';
import { Button }      from '../../components/ui/Button';
import { StatCard }    from '../../components/ui/StatCard';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { GradingAPI, GradingValidationError } from '../../lib/gradingApi';
import type {
  TAEventCreate, TAEventResponse,
  GradeAggregateResponse,
} from '../../lib/gradingApi';

// ── Constants ─────────────────────────────────────────────────────────────────
// Change this to the actual course ID for this TA's course
const COURSE_ID = 1;

// ── Helpers ───────────────────────────────────────────────────────────────────
type EventType = 'attendance' | 'quiz_score' | 'practical_score';
type Stage     = 'draft' | 'reviewed' | 'final';

function gradeColor(n: number) {
  return n >= 80 ? 'text-green-600' : n >= 60 ? 'text-amber-600' : 'text-red-600';
}
function stageVariant(s: string): 'success' | 'warning' | 'info' {
  return s === 'final' ? 'success' : s === 'reviewed' ? 'warning' : 'info';
}
function stageLabel(s: string) {
  return s === 'draft' ? 'Draft' : s === 'reviewed' ? 'Prof Review' : s === 'final' ? 'Approved' : '—';
}
function eventSummary(e: TAEventResponse): string {
  if (e.event_type === 'attendance')      return `Status: ${e.attendance_status}`;
  if (e.event_type === 'quiz_score')      return `${e.quiz_label}: ${e.quiz_score}/${e.quiz_max}`;
  if (e.event_type === 'practical_score') return `${e.practical_label}: ${e.practical_score}/${e.practical_max}`;
  return '';
}

// ── Event Form ────────────────────────────────────────────────────────────────
interface EventFormProps {
  aggregates: GradeAggregateResponse[];
  onSuccess:  () => void;
}

function EventForm({ aggregates, onSuccess }: EventFormProps) {
  const [eventType,  setEventType]  = useState<EventType>('attendance');
  const [studentId,  setStudentId]  = useState('');
  const [date,       setDate]       = useState(new Date().toISOString().slice(0, 10));
  const [attStatus,  setAttStatus]  = useState<'present' | 'absent'>('present');
  const [quizLabel,  setQuizLabel]  = useState('Quiz 1');
  const [quizScore,  setQuizScore]  = useState('');
  const [quizMax,    setQuizMax]    = useState('100');
  const [pracLabel,  setPracLabel]  = useState('Lab Grade');
  const [pracScore,  setPracScore]  = useState('');
  const [pracMax,    setPracMax]    = useState('100');
  const [notes,      setNotes]      = useState('');
  const [loading,    setLoading]    = useState(false);
  const [errors,     setErrors]     = useState<string[]>([]);
  const [success,    setSuccess]    = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!studentId) { setErrors(['Please select a student']); return; }
    setErrors([]); setSuccess(null); setLoading(true);

    const payload: TAEventCreate = {
      student_id: parseInt(studentId),
      course_id:  COURSE_ID,
      event_type: eventType,
      event_date: date,
      notes:      notes || undefined,
      ...(eventType === 'attendance'      && { attendance_status: attStatus }),
      ...(eventType === 'quiz_score'      && {
        quiz_label: quizLabel,
        quiz_score: parseFloat(quizScore),
        quiz_max:   parseFloat(quizMax),
      }),
      ...(eventType === 'practical_score' && {
        practical_label: pracLabel,
        practical_score: parseFloat(pracScore),
        practical_max:   parseFloat(pracMax),
      }),
    };

    try {
      const res = await GradingAPI.submitEvent(payload);
      setSuccess(res.message);
      setStudentId(''); setQuizScore(''); setPracScore(''); setNotes('');
      onSuccess();
      setTimeout(() => setSuccess(null), 4000);
    } catch (e) {
      if (e instanceof GradingValidationError) setErrors(e.details);
      else setErrors([(e as Error).message ?? 'Failed to submit event']);
    } finally {
      setLoading(false);
    }
  };

  const inp = 'w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500/30';

  return (
    <Card title="Submit TA Event" subtitle="Record attendance, quiz, or practical score — all actions are audit-logged">
      <div className="space-y-5">

        {/* Event type selector */}
        <div>
          <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-2">Event Type</p>
          <div className="flex gap-2 flex-wrap">
            {([
              ['attendance',      'Mark Attendance',     <CheckCircle2 className="w-3.5 h-3.5" />],
              ['quiz_score',      'Add Quiz Score',      <Star         className="w-3.5 h-3.5" />],
              ['practical_score', 'Add Practical Score', <Activity     className="w-3.5 h-3.5" />],
            ] as const).map(([type, label, icon]) => (
              <button
                key={type}
                onClick={() => setEventType(type)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  eventType === type
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-700 hover:border-red-300'
                }`}
              >
                {icon}{label}
              </button>
            ))}
          </div>
        </div>

        {/* Student + Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-500 mb-1.5">Student</label>
            <select value={studentId} onChange={e => setStudentId(e.target.value)} className={inp}>
              <option value="">Select student…</option>
              {aggregates.map(a => (
                <option key={a.student_id} value={a.student_id}>
                  {a.student_name ?? `Student #${a.student_id}`}
                  {a.student_number ? ` — ${a.student_number}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-500 mb-1.5">Date</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className={inp} />
          </div>
        </div>

        {/* Attendance */}
        {eventType === 'attendance' && (
          <div>
            <label className="block text-xs font-semibold text-neutral-500 mb-1.5">Attendance Status</label>
            <div className="flex gap-3">
              {(['present', 'absent'] as const).map(s => (
                <button
                  key={s}
                  onClick={() => setAttStatus(s)}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                    attStatus === s
                      ? s === 'present'
                        ? 'bg-green-600 text-white border-green-600'
                        : 'bg-red-600 text-white border-red-600'
                      : 'bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-600 hover:border-neutral-400'
                  }`}
                >
                  {s === 'present'
                    ? <CheckCircle2 className="w-4 h-4" />
                    : <XCircle      className="w-4 h-4" />}
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quiz */}
        {eventType === 'quiz_score' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-500 mb-1.5">Quiz Label</label>
              <input value={quizLabel} onChange={e => setQuizLabel(e.target.value)} placeholder="e.g. Quiz 1" className={inp} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-500 mb-1.5">Score</label>
              <input type="number" value={quizScore} onChange={e => setQuizScore(e.target.value)} placeholder="0" min="0" className={inp} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-500 mb-1.5">Max Score</label>
              <input type="number" value={quizMax} onChange={e => setQuizMax(e.target.value)} placeholder="100" min="1" className={inp} />
            </div>
          </div>
        )}

        {/* Practical */}
        {eventType === 'practical_score' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-500 mb-1.5">Practical Label</label>
              <input value={pracLabel} onChange={e => setPracLabel(e.target.value)} placeholder="e.g. Lab 1" className={inp} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-500 mb-1.5">Score</label>
              <input type="number" value={pracScore} onChange={e => setPracScore(e.target.value)} placeholder="0" min="0" className={inp} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-500 mb-1.5">Max Score</label>
              <input type="number" value={pracMax} onChange={e => setPracMax(e.target.value)} placeholder="100" min="1" className={inp} />
            </div>
          </div>
        )}

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold text-neutral-500 mb-1.5">Notes (optional)</label>
          <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes…" className={inp} />
        </div>

        {/* Errors */}
        {errors.length > 0 && (
          <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/20 p-3 space-y-1">
            {errors.map((err, i) => (
              <div key={i} className="flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <p className="text-xs text-red-700 dark:text-red-400">{err}</p>
              </div>
            ))}
          </div>
        )}

        {/* Success */}
        {success && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800">
            <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
            <p className="text-sm text-green-700 dark:text-green-400">{success}</p>
          </div>
        )}

        {/* ✅ SUBMIT BUTTON */}
        <Button onClick={handleSubmit} disabled={loading} className="w-full justify-center gap-2">
          {loading
            ? <><Loader2 className="w-4 h-4 animate-spin" />Submitting…</>
            : <><Send    className="w-4 h-4" />Submit Event</>}
        </Button>
      </div>
    </Card>
  );
}

// ── Aggregates Table ──────────────────────────────────────────────────────────
interface AggregatesTableProps {
  aggregates: GradeAggregateResponse[];
  loading:    boolean;
  onRefresh:  () => void;
  onSubmitDraft: () => void;
  submitting: boolean;
}

function AggregatesTable({ aggregates, loading, onRefresh, onSubmitDraft, submitting }: AggregatesTableProps) {
  const avgWeighted    = aggregates.length ? Math.round(aggregates.reduce((s, a) => s + a.weighted_score, 0) / aggregates.length) : 0;
  const avgAttendance  = aggregates.length ? Math.round(aggregates.reduce((s, a) => s + a.attendance_rate, 0) / aggregates.length) : 0;
  const draftCount     = aggregates.filter(a => !a.current_stage || a.current_stage === 'draft').length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard title="Students"       value={String(aggregates.length)} subtitle="Enrolled"         icon={Users}        color="red"    />
        <StatCard title="Avg Weighted"   value={`${avgWeighted}%`}        subtitle="All students"     icon={BarChart2}    color="blue"   />
        <StatCard title="Avg Attendance" value={`${avgAttendance}%`}      subtitle="This semester"    icon={CheckCircle2} color="green"  />
        <StatCard title="Pending Draft"  value={String(draftCount)}       subtitle="Await professor"  icon={ClipboardList} color="orange" />
      </div>

      <Card title="Computed Grades" subtitle="Auto-calculated from events — read-only, updated on every submission">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <p className="text-xs text-neutral-400">Last updated live from database</p>
          <div className="flex gap-2 flex-wrap">
            {/* ✅ REFRESH BUTTON */}
            <Button variant="secondary" size="sm" onClick={onRefresh} disabled={loading}>
              {loading
                ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                : <RefreshCw className="w-3.5 h-3.5" />}
              Refresh
            </Button>
            {/* ✅ EXPORT CSV BUTTON */}
            <Button variant="secondary" size="sm" onClick={() => GradingAPI.downloadExcel(COURSE_ID)}>
              <Download className="w-3.5 h-3.5" /> Export Excel
            </Button>
            {/* ✅ SEND TO PROFESSOR BUTTON */}
            <Button size="sm" onClick={onSubmitDraft} disabled={submitting || aggregates.length === 0}>
              {submitting
                ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Sending…</>
                : <><Send    className="w-3.5 h-3.5" />Send to Professor</>}
            </Button>
          </div>
        </div>

        {loading && aggregates.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-red-600" />
          </div>
        ) : aggregates.length === 0 ? (
          <div className="text-center py-10 text-neutral-400 text-sm">No grade data yet — submit events above</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-neutral-800">
                  {['Student', 'Attendance', 'Quiz Avg', 'Practical', 'Weighted Score', 'Stage', 'Updated'].map(h => (
                    <th key={h} className="text-left py-3 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {aggregates.map(a => (
                  <tr key={a.student_id} className="border-b border-neutral-100 dark:border-neutral-800 last:border-0 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center shrink-0">
                          <span className="text-xs font-bold text-red-700 dark:text-red-400">
                            {(a.student_name ?? 'S').charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium text-neutral-900 dark:text-white whitespace-nowrap">{a.student_name ?? `Student #${a.student_id}`}</p>
                          {a.student_number && <p className="text-xs text-neutral-400">{a.student_number}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={a.attendance_rate} size="sm" className="w-14" />
                        <span className={`text-xs font-bold ${gradeColor(a.attendance_rate)}`}>
                          {a.attended_sessions}/{a.total_sessions}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`font-bold ${gradeColor(a.quiz_avg)}`}>{a.quiz_avg.toFixed(1)}%</span>
                      {a.quiz_scores.length > 0 && (
                        <p className="text-xs text-neutral-400 mt-0.5">{a.quiz_scores.map(q => q.label).join(', ')}</p>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`font-bold ${gradeColor(a.practical_score_total)}`}>{a.practical_score_total.toFixed(1)}%</span>
                      {a.practical_scores.length > 0 && (
                        <p className="text-xs text-neutral-400 mt-0.5">{a.practical_scores.map(p => p.label).join(', ')}</p>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={a.weighted_score} size="sm" className="w-16" />
                        <span className={`font-bold text-sm ${gradeColor(a.weighted_score)}`}>{a.weighted_score.toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant={stageVariant(a.current_stage ?? 'draft')}>
                        {stageLabel(a.current_stage ?? 'draft')}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-xs text-neutral-400 whitespace-nowrap">
                      {a.last_computed_at
                        ? new Date(a.last_computed_at).toLocaleTimeString()
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

// ── Audit Log ─────────────────────────────────────────────────────────────────
function AuditLogPanel({ events, loading }: { events: TAEventResponse[]; loading: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? events : events.slice(0, 6);

  const typeBadge = (t: string): 'success' | 'info' | 'warning' =>
    t === 'attendance' ? 'success' : t === 'quiz_score' ? 'info' : 'warning';
  const typeLabel = (t: string) =>
    t === 'attendance' ? 'Attendance' : t === 'quiz_score' ? 'Quiz' : 'Practical';

  return (
    <Card title="Audit Log" subtitle="Every event you submitted — immutable, timestamped, traced to your account">
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-red-600" />
        </div>
      ) : events.length === 0 ? (
        <p className="text-sm text-neutral-400 text-center py-6">No events submitted yet for this course</p>
      ) : (
        <div className="space-y-2">
          {shown.map(e => (
            <div key={e.id} className="flex items-start gap-3 p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <Badge variant={typeBadge(e.event_type)}>{typeLabel(e.event_type)}</Badge>
                  <span className="text-sm font-semibold text-neutral-900 dark:text-white truncate">
                    {e.student_name ?? `Student #${e.student_id}`}
                  </span>
                  <span className="text-xs text-neutral-400">{e.event_date}</span>
                </div>
                <p className="text-xs text-neutral-500">{eventSummary(e)}</p>
                {e.notes && <p className="text-xs text-neutral-400 mt-0.5 italic">{e.notes}</p>}
              </div>
              <span className="text-xs text-neutral-400 shrink-0 flex items-center gap-1 whitespace-nowrap">
                <Clock className="w-3 h-3" />
                {new Date(e.created_at).toLocaleTimeString()}
              </span>
            </div>
          ))}
          {events.length > 6 && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="w-full flex items-center justify-center gap-1 text-xs text-red-600 hover:text-red-700 py-1"
            >
              {expanded
                ? <><ChevronUp   className="w-3 h-3" />Show less</>
                : <><ChevronDown className="w-3 h-3" />Show all {events.length} events</>}
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export function TAGrading() {
  const [aggregates,  setAggregates]  = useState<GradeAggregateResponse[]>([]);
  const [events,      setEvents]      = useState<TAEventResponse[]>([]);
  const [tab,         setTab]         = useState<'event' | 'grades' | 'audit'>('event');
  const [loadingAgg,  setLoadingAgg]  = useState(false);
  const [loadingEvt,  setLoadingEvt]  = useState(false);
  const [submitting,  setSubmitting]  = useState(false);
  const [draftMsg,    setDraftMsg]    = useState<string | null>(null);
  const [draftErr,    setDraftErr]    = useState<string | null>(null);

  const loadAggregates = useCallback(async () => {
    setLoadingAgg(true);
    try {
      const data = await GradingAPI.getAggregates(COURSE_ID);
      setAggregates(data);
    } catch (e) {
      console.error('Failed to load aggregates:', e);
    } finally {
      setLoadingAgg(false);
    }
  }, []);

  const loadEvents = useCallback(async () => {
    setLoadingEvt(true);
    try {
      const data = await GradingAPI.getEvents(COURSE_ID);
      setEvents(data);
    } catch (e) {
      console.error('Failed to load events:', e);
    } finally {
      setLoadingEvt(false);
    }
  }, []);

  useEffect(() => {
    loadAggregates();
    loadEvents();
  }, [loadAggregates, loadEvents]);

  const handleEventSuccess = () => {
    loadAggregates();
    loadEvents();
  };

  // ✅ SEND DRAFT TO PROFESSOR
  const handleSubmitDraft = async () => {
    setSubmitting(true);
    setDraftMsg(null);
    setDraftErr(null);
    try {
      const res = await GradingAPI.submitDraft(COURSE_ID);
      setDraftMsg(res.message);
      loadAggregates();
      setTimeout(() => setDraftMsg(null), 5000);
    } catch (e) {
      setDraftErr((e as Error).message ?? 'Failed to submit draft');
      setTimeout(() => setDraftErr(null), 5000);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 p-4 lg:p-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">TA Grading — Event System</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Submit attendance, quiz, and practical events — grades computed automatically from your inputs
          </p>
        </div>
        <span className="text-xs bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 px-3 py-1.5 rounded-full font-medium">
          CS201 — Data Structures
        </span>
      </div>

      {/* Draft success / error banners */}
      {draftMsg && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800">
          <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
          <p className="text-sm font-medium text-green-700 dark:text-green-400">{draftMsg}</p>
        </div>
      )}
      {draftErr && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          <p className="text-sm font-medium text-red-700 dark:text-red-400">{draftErr}</p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-0 border-b border-neutral-200 dark:border-neutral-800">
        {([
          ['event',  'Submit Event',              <Send          className="w-4 h-4" />],
          ['grades', `Computed Grades (${aggregates.length})`, <BarChart2    className="w-4 h-4" />],
          ['audit',  `Audit Log (${events.length})`,           <ClipboardList className="w-4 h-4" />],
        ] as const).map(([id, label, icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === id
                ? 'border-red-600 text-red-600'
                : 'border-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
            }`}
          >
            {icon}{label}
          </button>
        ))}
      </div>

      {tab === 'event'  && <EventForm aggregates={aggregates} onSuccess={handleEventSuccess} />}
      {tab === 'grades' && (
        <AggregatesTable
          aggregates={aggregates}
          loading={loadingAgg}
          onRefresh={loadAggregates}
          onSubmitDraft={handleSubmitDraft}
          submitting={submitting}
        />
      )}
      {tab === 'audit'  && <AuditLogPanel events={events} loading={loadingEvt} />}
    </div>
  );
}
