// src/pages/professor/ProfessorGradeReview.tsx
// Professor review layer — fully connected to /api/grading backend

import { useState, useEffect, useCallback } from 'react';
import {
  Download, Send, CheckCircle2, Eye, AlertCircle,
  BarChart2, Users, Star, TrendingUp, Loader2,
  RefreshCw, Shield, ClipboardList, ChevronDown, ChevronUp,
  Clock, AlertTriangle,
} from 'lucide-react';
import { Card }        from '../../components/ui/Card';
import { Badge }       from '../../components/ui/Badge';
import { Button }      from '../../components/ui/Button';
import { StatCard }    from '../../components/ui/StatCard';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { GradingAPI }  from '../../lib/gradingApi';
import type { GradeVersionResponse, AuditEntry, CourseWeightsResponse } from '../../lib/gradingApi';

// ── Constants ─────────────────────────────────────────────────────────────────
const COURSE_ID = 1;

// ── Helpers ───────────────────────────────────────────────────────────────────
function gradeColor(n: number) {
  return n >= 80 ? 'text-green-600' : n >= 60 ? 'text-amber-600' : 'text-red-600';
}
function letterGrade(n: number) {
  return n >= 90 ? 'A+' : n >= 85 ? 'A' : n >= 80 ? 'B+' : n >= 75 ? 'B'
       : n >= 70 ? 'C+' : n >= 65 ? 'C' : n >= 60 ? 'D' : 'F';
}
function computeFinal(v: GradeVersionResponse, bonus: number, cw: number, cwWeight: number): number {
  const weighted = v.weighted_score ?? 0;
  const cwPct    = Math.min((cw / 100) * cwWeight, cwWeight);
  return Math.min(weighted + cwPct + bonus, 100);
}

// ── Grade Row ─────────────────────────────────────────────────────────────────
interface GradeRowProps {
  version:  GradeVersionResponse;
  bonus:    number;
  cw:       number;
  cwWeight: number;
  notes:    string;
  selected: boolean;
  onSelect: (id: number) => void;
  onBonus:  (id: number, v: number) => void;
  onCW:     (id: number, v: number) => void;
  onNotes:  (id: number, v: string) => void;
}

function GradeRow({ version, bonus, cw, cwWeight, notes, selected, onSelect, onBonus, onCW, onNotes }: GradeRowProps) {
  const final = computeFinal(version, bonus, cw, cwWeight);
  const inp = 'px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs text-center focus:outline-none focus:ring-2 focus:ring-red-500/30 w-16';

  return (
    <tr className={`border-b border-neutral-100 dark:border-neutral-800 last:border-0 transition-colors ${selected ? 'bg-red-50/40 dark:bg-red-950/10' : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40'}`}>
      <td className="py-3 px-3">
        <input type="checkbox" checked={selected} onChange={() => onSelect(version.student_id)} className="rounded" />
      </td>
      <td className="py-3 px-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center shrink-0">
            <span className="text-xs font-bold text-red-700 dark:text-red-400">
              {(version.student_name ?? 'S').charAt(0).toUpperCase()}
            </span>
          </div>
          <div>
            <p className="text-sm font-semibold text-neutral-900 dark:text-white whitespace-nowrap">{version.student_name ?? `#${version.student_id}`}</p>
            <p className="text-xs text-neutral-400">v{version.version_number}</p>
          </div>
        </div>
      </td>
      <td className="py-3 px-3">
        <div className="flex items-center gap-1.5">
          <ProgressBar value={version.attendance_rate ?? 0} size="sm" className="w-12" />
          <span className={`text-xs font-bold ${gradeColor(version.attendance_rate ?? 0)}`}>{(version.attendance_rate ?? 0).toFixed(0)}%</span>
        </div>
      </td>
      <td className="py-3 px-3 text-sm font-bold"><span className={gradeColor(version.quiz_avg ?? 0)}>{(version.quiz_avg ?? 0).toFixed(1)}%</span></td>
      <td className="py-3 px-3 text-sm font-bold"><span className={gradeColor(version.practical_total ?? 0)}>{(version.practical_total ?? 0).toFixed(1)}%</span></td>
      <td className="py-3 px-3 text-sm font-bold"><span className={gradeColor(version.weighted_score ?? 0)}>{(version.weighted_score ?? 0).toFixed(1)}%</span></td>

      {/* ✅ BONUS INPUT */}
      <td className="py-3 px-3">
        <div className="flex items-center gap-1">
          <span className="text-xs text-green-600 font-bold">+</span>
          <input type="number" min="0" max="10" step="0.5" value={bonus}
            onChange={e => onBonus(version.student_id, parseFloat(e.target.value) || 0)}
            className={inp} />
        </div>
      </td>

      {/* ✅ COURSEWORK INPUT */}
      <td className="py-3 px-3">
        <input type="number" min="0" max="100" value={cw}
          onChange={e => onCW(version.student_id, parseFloat(e.target.value) || 0)}
          className={inp} />
      </td>

      <td className="py-3 px-3">
        <div className="flex items-center gap-2">
          <span className={`text-sm font-bold ${gradeColor(final)}`}>{final.toFixed(1)}%</span>
          <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${final >= 60 ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
            {letterGrade(final)}
          </span>
        </div>
      </td>

      {/* ✅ NOTES INPUT */}
      <td className="py-3 px-3">
        <input value={notes} onChange={e => onNotes(version.student_id, e.target.value)}
          placeholder="Notes…"
          className="w-28 px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-xs focus:outline-none focus:border-red-400" />
      </td>
    </tr>
  );
}

// ── Preview Modal ─────────────────────────────────────────────────────────────
function PreviewModal({
  versions, bonusMap, cwMap, cwWeight,
  onClose, onSend, sending,
}: {
  versions: GradeVersionResponse[];
  bonusMap: Record<number, number>;
  cwMap:    Record<number, number>;
  cwWeight: number;
  onClose:  () => void;
  onSend:   () => void;
  sending:  boolean;
}) {
  const passing = versions.filter(v => computeFinal(v, bonusMap[v.student_id] ?? 0, cwMap[v.student_id] ?? 0, cwWeight) >= 60).length;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden">
        <div className="p-6 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-neutral-900 dark:text-white">Final Grade Preview</h2>
            <p className="text-xs text-neutral-500 mt-0.5">{versions.length} students · {passing} passing</p>
          </div>
          <span className="text-sm font-semibold text-green-600 bg-green-50 dark:bg-green-950/30 px-3 py-1 rounded-full">
            {passing}/{versions.length} ≥ 60%
          </span>
        </div>
        <div className="overflow-y-auto flex-1 p-4 space-y-2">
          {versions.map(v => {
            const final = computeFinal(v, bonusMap[v.student_id] ?? 0, cwMap[v.student_id] ?? 0, cwWeight);
            return (
              <div key={v.student_id} className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800">
                <div>
                  <p className="text-sm font-semibold text-neutral-900 dark:text-white">{v.student_name ?? `#${v.student_id}`}</p>
                  <div className="flex gap-3 text-xs text-neutral-400 mt-0.5">
                    <span>Base: {(v.weighted_score ?? 0).toFixed(1)}%</span>
                    {(bonusMap[v.student_id] ?? 0) > 0 && <span className="text-green-600">+{bonusMap[v.student_id]} bonus</span>}
                    {(cwMap[v.student_id] ?? 0) > 0 && <span className="text-blue-600">CW: {cwMap[v.student_id]}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-base font-bold ${gradeColor(final)}`}>{final.toFixed(1)}%</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded ${final >= 60 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {letterGrade(final)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="p-5 border-t border-neutral-200 dark:border-neutral-800 flex gap-3">
          <Button variant="secondary" onClick={onClose} className="flex-1 justify-center" disabled={sending}>Cancel</Button>
          {/* ✅ CONFIRM SEND TO ADMIN BUTTON */}
          <Button onClick={onSend} disabled={sending} className="flex-1 justify-center">
            {sending
              ? <><Loader2 className="w-4 h-4 animate-spin" />Sending…</>
              : <><Send    className="w-4 h-4" />Confirm & Send to Admin</>}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Audit Trail Panel ─────────────────────────────────────────────────────────
function AuditTrailPanel({ logs, loading }: { logs: AuditEntry[]; loading: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? logs : logs.slice(0, 5);

  return (
    <Card title="Audit Trail" subtitle="Complete traceability — every action by every role">
      {loading ? (
        <div className="flex items-center justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-red-600" /></div>
      ) : logs.length === 0 ? (
        <p className="text-sm text-neutral-400 text-center py-6">No audit records yet</p>
      ) : (
        <div className="space-y-2">
          {shown.map(log => {
            const roleVariant: Record<string, 'success' | 'warning' | 'info'> = { admin: 'success', professor: 'warning', ta: 'info' };
            let before: string | null = null, after: string | null = null;
            try {
              if (log.old_value) { const o = JSON.parse(log.old_value); before = Object.entries(o).map(([k,v]) => `${k}: ${v}`).join(', '); }
              if (log.new_value) { const n = JSON.parse(log.new_value); after  = Object.entries(n).filter(([k]) => k !== 'student_name').map(([k,v]) => `${k}: ${v}`).join(', '); }
            } catch (_) {}
            return (
              <div key={log.id} className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <Badge variant={roleVariant[log.actor_role] ?? 'info'}>{log.actor_role.toUpperCase()}</Badge>
                      <span className="text-sm font-semibold text-neutral-900 dark:text-white">{log.actor_name}</span>
                      {log.student_name && <span className="text-xs text-neutral-400">→ {log.student_name}</span>}
                    </div>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">{log.action}</p>
                    {(before || after) && (
                      <p className="text-xs mt-0.5">
                        {before && <span className="text-red-500">Before: {before}</span>}
                        {before && after && <span className="text-neutral-400"> → </span>}
                        {after  && <span className="text-green-600">After: {after}</span>}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-neutral-400 shrink-0 flex items-center gap-1 whitespace-nowrap">
                    <Clock className="w-3 h-3" />
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
              </div>
            );
          })}
          {logs.length > 5 && (
            <button onClick={() => setExpanded(!expanded)}
              className="w-full text-xs text-red-600 hover:text-red-700 flex items-center justify-center gap-1 py-1">
              {expanded
                ? <><ChevronUp   className="w-3 h-3" />Show less</>
                : <><ChevronDown className="w-3 h-3" />Show all {logs.length} entries</>}
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

// ── Grade Formula Panel ───────────────────────────────────────────────────────
function GradeFormulaPanel({
  weights, onSave, saving,
}: {
  weights:  CourseWeightsResponse | null;
  onSave:   (w: CourseWeightsResponse) => void;
  saving:   boolean;
}) {
  const [att,  setAtt]  = useState(weights?.attendance_weight  ?? 10);
  const [quiz, setQuiz] = useState(weights?.quiz_weight         ?? 30);
  const [prac, setPrac] = useState(weights?.practical_weight   ?? 40);
  const [cw,   setCw]   = useState(weights?.coursework_weight  ?? 20);
  const [sess, setSess] = useState(weights?.total_sessions      ?? 25);

  useEffect(() => {
    if (weights) { setAtt(weights.attendance_weight); setQuiz(weights.quiz_weight); setPrac(weights.practical_weight); setCw(weights.coursework_weight); setSess(weights.total_sessions); }
  }, [weights]);

  const total   = att + quiz + prac + cw;
  const invalid = Math.abs(total - 100) > 0.01;

  const inp = 'w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/30';

  return (
    <Card title="Grade Weight Formula" subtitle="Configure how final grades are calculated — all aggregates recompute on save">
      <div className="space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {([
            ['Attendance %',   att,  setAtt],
            ['Quiz %',         quiz, setQuiz],
            ['Practical %',    prac, setPrac],
            ['Coursework %',   cw,   setCw],
          ] as const).map(([label, val, setter]) => (
            <div key={label}>
              <label className="block text-xs font-semibold text-neutral-500 mb-1.5">{label}</label>
              <input type="number" min="0" max="100" step="5" value={val}
                onChange={e => setter(parseFloat(e.target.value) || 0)}
                className={inp} />
            </div>
          ))}
        </div>
        <div className="max-w-xs">
          <label className="block text-xs font-semibold text-neutral-500 mb-1.5">Total Sessions in Semester</label>
          <input type="number" min="1" value={sess} onChange={e => setSess(parseInt(e.target.value) || 1)} className={inp} />
        </div>

        {/* Weight sum indicator */}
        <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${invalid ? 'bg-amber-50 dark:bg-amber-950/20 border border-amber-200' : 'bg-green-50 dark:bg-green-950/20 border border-green-200'}`}>
          {invalid
            ? <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            : <CheckCircle2  className="w-4 h-4 text-green-600 shrink-0" />}
          <p className={`text-sm font-medium ${invalid ? 'text-amber-700 dark:text-amber-400' : 'text-green-700 dark:text-green-400'}`}>
            {invalid ? `Weights sum to ${total}% — must equal 100%` : 'Weights sum to 100% ✓'}
          </p>
        </div>

        {/* ✅ SAVE FORMULA BUTTON */}
        <Button
          disabled={invalid || saving}
          onClick={() => onSave({ course_id: COURSE_ID, attendance_weight: att, quiz_weight: quiz, practical_weight: prac, coursework_weight: cw, max_quiz_score: weights?.max_quiz_score ?? 100, max_practical: weights?.max_practical ?? 100, total_sessions: sess })}
          className="gap-2"
        >
          {saving
            ? <><Loader2 className="w-4 h-4 animate-spin" />Saving & Recomputing…</>
            : <><CheckCircle2 className="w-4 h-4" />Save & Recompute All Grades</>}
        </Button>
      </div>
    </Card>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export function ProfessorGradeReview() {
  const [versions,    setVersions]    = useState<GradeVersionResponse[]>([]);
  const [auditLogs,   setAuditLogs]   = useState<AuditEntry[]>([]);
  const [weights,     setWeights]     = useState<CourseWeightsResponse | null>(null);
  const [bonusMap,    setBonusMap]    = useState<Record<number, number>>({});
  const [cwMap,       setCwMap]       = useState<Record<number, number>>({});
  const [notesMap,    setNotesMap]    = useState<Record<number, string>>({});
  const [selected,    setSelected]    = useState<Set<number>>(new Set());
  const [tab,         setTab]         = useState<'review' | 'audit' | 'formula'>('review');
  const [showPreview, setPreview]     = useState(false);

  const [loadingV,    setLoadingV]    = useState(false);
  const [loadingA,    setLoadingA]    = useState(false);
  const [sending,     setSending]     = useState(false);
  const [savingW,     setSavingW]     = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [successMsg,  setSuccessMsg]  = useState<string | null>(null);
  const [errorMsg,    setErrorMsg]    = useState<string | null>(null);

  const cwWeight = weights?.coursework_weight ?? 20;

  const loadVersions = useCallback(async () => {
    setLoadingV(true);
    try {
      const data = await GradingAPI.getVersions(COURSE_ID, 'draft');
      setVersions(data);
      // Init bonus/cw/notes maps from existing data
      const bm: Record<number,number> = {};
      const cm: Record<number,number> = {};
      const nm: Record<number,string> = {};
      data.forEach(v => {
        bm[v.student_id] = v.bonus_marks ?? 0;
        cm[v.student_id] = v.coursework_marks ?? 0;
        nm[v.student_id] = v.professor_notes ?? '';
      });
      setBonusMap(bm); setCwMap(cm); setNotesMap(nm);
    } catch (e) { console.error(e); }
    finally { setLoadingV(false); }
  }, []);

  const loadAudit = useCallback(async () => {
    setLoadingA(true);
    try {
      const res = await GradingAPI.getAuditTrail(COURSE_ID);
      setAuditLogs(res.logs);
    } catch (e) { console.error(e); }
    finally { setLoadingA(false); }
  }, []);

  const loadWeights = useCallback(async () => {
    try { const w = await GradingAPI.getWeights(COURSE_ID); setWeights(w); }
    catch (e) { console.error(e); }
  }, []);

  useEffect(() => {
    loadVersions(); loadAudit(); loadWeights();
  }, [loadVersions, loadAudit, loadWeights]);

  const toggleSelect = (id: number) => setSelected(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });
  const toggleAll = () => setSelected(
    selected.size === versions.length ? new Set() : new Set(versions.map(v => v.student_id))
  );

  // ✅ SEND REVIEWED GRADES TO ADMIN
  const handleSendToAdmin = async () => {
    setSending(true);
    try {
      const studentIds = versions.map(v => v.student_id);
      // Apply bonus/cw per-student — send individual review calls
      for (const sid of studentIds) {
        await GradingAPI.reviewGrades({
          student_ids:      [sid],
          course_id:        COURSE_ID,
          bonus_marks:      bonusMap[sid] ?? 0,
          coursework_marks: cwMap[sid]    ?? 0,
          professor_notes:  notesMap[sid] ?? '',
        });
      }
      setSuccessMsg(`${studentIds.length} student grades reviewed and sent to admin for final approval!`);
      setPreview(false);
      loadVersions(); loadAudit();
      setTimeout(() => setSuccessMsg(null), 6000);
    } catch (e) {
      setErrorMsg((e as Error).message ?? 'Failed to send to admin');
      setTimeout(() => setErrorMsg(null), 5000);
    } finally {
      setSending(false);
    }
  };

  // ✅ DOWNLOAD EXCEL
  const handleDownload = async () => {
    setDownloading(true);
    try {
      await GradingAPI.downloadExcel(COURSE_ID);
    } catch (e) {
      setErrorMsg('Failed to download Excel: ' + (e as Error).message);
      setTimeout(() => setErrorMsg(null), 4000);
    } finally {
      setDownloading(false);
    }
  };

  // ✅ SAVE WEIGHTS
  const handleSaveWeights = async (w: CourseWeightsResponse) => {
    setSavingW(true);
    try {
      const updated = await GradingAPI.updateWeights(COURSE_ID, w);
      setWeights(updated);
      setSuccessMsg('Grade formula updated — all aggregates recomputed');
      setTimeout(() => setSuccessMsg(null), 4000);
      loadVersions();
    } catch (e) {
      setErrorMsg((e as Error).message ?? 'Failed to save weights');
      setTimeout(() => setErrorMsg(null), 4000);
    } finally {
      setSavingW(false);
    }
  };

  const avgFinal = versions.length
    ? versions.reduce((s, v) => s + computeFinal(v, bonusMap[v.student_id] ?? 0, cwMap[v.student_id] ?? 0, cwWeight), 0) / versions.length
    : 0;
  const passing = versions.filter(v => computeFinal(v, bonusMap[v.student_id] ?? 0, cwMap[v.student_id] ?? 0, cwWeight) >= 60).length;

  return (
    <div className="space-y-6 p-4 lg:p-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Grade Review — Professor</h1>
          <p className="text-sm text-neutral-500 mt-0.5">CS201 — Review TA-submitted grades, adjust bonus & coursework, then send to admin</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {/* ✅ DOWNLOAD EXCEL BUTTON */}
          <Button variant="secondary" onClick={handleDownload} disabled={downloading}>
            {downloading
              ? <><Loader2 className="w-4 h-4 animate-spin" />Preparing…</>
              : <><Download className="w-4 h-4" />Download Excel (5 sheets)</>}
          </Button>
          {/* ✅ PREVIEW & SEND BUTTON */}
          <Button onClick={() => setPreview(true)} disabled={versions.length === 0}>
            <Eye className="w-4 h-4" /> Preview & Send to Admin
          </Button>
        </div>
      </div>

      {/* Banners */}
      {successMsg && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800">
          <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
          <p className="text-sm font-medium text-green-700 dark:text-green-400">{successMsg}</p>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          <p className="text-sm font-medium text-red-700 dark:text-red-400">{errorMsg}</p>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard title="Students"   value={String(versions.length)}     subtitle="Draft submissions"  icon={Users}        color="red"    />
        <StatCard title="Class Avg"  value={`${avgFinal.toFixed(1)}%`}   subtitle="With adjustments"  icon={BarChart2}    color="blue"   />
        <StatCard title="Passing"    value={`${passing}/${versions.length}`} subtitle="≥ 60%"          icon={CheckCircle2} color="green"  />
        <StatCard title="Reviewed"   value={String(versions.filter(v => v.stage === 'reviewed').length)} subtitle="Sent to admin" icon={Shield} color="purple" />
      </div>

      {/* Tabs */}
      <div className="flex border-b border-neutral-200 dark:border-neutral-800">
        {([
          ['review',  'Grade Review',   <Star          className="w-4 h-4" />],
          ['audit',   'Audit Trail',    <ClipboardList className="w-4 h-4" />],
          ['formula', 'Grade Formula',  <TrendingUp    className="w-4 h-4" />],
        ] as const).map(([id, label, icon]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${tab === id ? 'border-red-600 text-red-600' : 'border-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'}`}>
            {icon}{label}
          </button>
        ))}
      </div>

      {/* Review Tab */}
      {tab === 'review' && (
        <div className="space-y-4">
          {/* Bulk action bar */}
          {selected.size > 0 && (
            <div className="flex items-center gap-3 px-4 py-3 bg-red-50 dark:bg-red-950/20 rounded-xl border border-red-200 dark:border-red-800 flex-wrap">
              <span className="text-sm font-semibold text-red-700 dark:text-red-400">{selected.size} selected</span>
              <div className="flex items-center gap-2 flex-wrap">
                <label className="text-xs text-neutral-500">Set Bonus:</label>
                <input type="number" min="0" max="10" step="0.5" placeholder="0"
                  className="w-14 px-2 py-1 rounded border text-xs bg-white dark:bg-neutral-800 focus:outline-none"
                  onChange={e => {
                    const v = parseFloat(e.target.value) || 0;
                    setBonusMap(prev => { const next = {...prev}; selected.forEach(id => next[id] = v); return next; });
                  }} />
                <label className="text-xs text-neutral-500">Set CW:</label>
                <input type="number" min="0" max="100" placeholder="0"
                  className="w-14 px-2 py-1 rounded border text-xs bg-white dark:bg-neutral-800 focus:outline-none"
                  onChange={e => {
                    const v = parseFloat(e.target.value) || 0;
                    setCwMap(prev => { const next = {...prev}; selected.forEach(id => next[id] = v); return next; });
                  }} />
              </div>
            </div>
          )}

          <Card title="Draft Grade Sheet" subtitle="TA-computed base grades — adjust bonus marks and coursework below">
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <p className="text-xs text-neutral-400">
                Columns: Attendance · Quiz · Practical → Weighted (auto) + Bonus + Coursework = Final
              </p>
              {/* ✅ REFRESH BUTTON */}
              <Button variant="secondary" size="sm" onClick={loadVersions} disabled={loadingV}>
                {loadingV ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                Refresh
              </Button>
            </div>

            {loadingV && versions.length === 0 ? (
              <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-red-600" /></div>
            ) : versions.length === 0 ? (
              <div className="text-center py-10">
                <AlertCircle className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
                <p className="text-sm text-neutral-400">No draft grades yet — ask the TA to submit and send drafts</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-neutral-800">
                      <th className="py-3 px-3">
                        <input type="checkbox"
                          checked={selected.size === versions.length && versions.length > 0}
                          onChange={toggleAll} className="rounded" />
                      </th>
                      {['Student','Attend','Quiz','Practical','Weighted','Bonus ▲','Coursework','Final','Notes'].map(h => (
                        <th key={h} className="text-left py-3 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {versions.map(v => (
                      <GradeRow
                        key={v.student_id}
                        version={v}
                        bonus={bonusMap[v.student_id] ?? 0}
                        cw={cwMap[v.student_id] ?? 0}
                        cwWeight={cwWeight}
                        notes={notesMap[v.student_id] ?? ''}
                        selected={selected.has(v.student_id)}
                        onSelect={toggleSelect}
                        onBonus={(id, val) => setBonusMap(prev => ({...prev, [id]: val}))}
                        onCW={(id, val) => setCwMap(prev => ({...prev, [id]: val}))}
                        onNotes={(id, val) => setNotesMap(prev => ({...prev, [id]: val}))}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {versions.length > 0 && (
              <div className="flex gap-3 mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-800 flex-wrap">
                {/* ✅ PREVIEW BUTTON */}
                <Button onClick={() => setPreview(true)} className="justify-center">
                  <Eye className="w-4 h-4" /> Preview Final Grades
                </Button>
                {/* ✅ DOWNLOAD BUTTON */}
                <Button variant="secondary" onClick={handleDownload} disabled={downloading} className="justify-center">
                  {downloading
                    ? <><Loader2 className="w-4 h-4 animate-spin" />Preparing…</>
                    : <><Download className="w-4 h-4" />Download Excel (5 sheets)</>}
                </Button>
                {/* ✅ DIRECT SEND BUTTON */}
                <Button variant="secondary" onClick={handleSendToAdmin} disabled={sending} className="justify-center">
                  {sending
                    ? <><Loader2 className="w-4 h-4 animate-spin" />Sending…</>
                    : <><Send    className="w-4 h-4" />Send to Admin</>}
                </Button>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'audit'   && <AuditTrailPanel logs={auditLogs} loading={loadingA} />}
      {tab === 'formula' && <GradeFormulaPanel weights={weights} onSave={handleSaveWeights} saving={savingW} />}

      {/* Preview Modal */}
      {showPreview && (
        <PreviewModal
          versions={versions}
          bonusMap={bonusMap}
          cwMap={cwMap}
          cwWeight={cwWeight}
          onClose={() => setPreview(false)}
          onSend={handleSendToAdmin}
          sending={sending}
        />
      )}
    </div>
  );
}
