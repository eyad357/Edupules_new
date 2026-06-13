// src/pages/AdminGradeApproval.tsx
// Admin final approval layer — fully connected to /api/grading backend

import { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2, XCircle, Download, Shield,
  BarChart2, Users, Clock, ClipboardList,
  ChevronDown, ChevronUp, Loader2, RefreshCw,
  AlertCircle, RotateCcw,
} from 'lucide-react';
import { Card }        from '../components/ui/Card';
import { Badge }       from '../components/ui/Badge';
import { Button }      from '../components/ui/Button';
import { StatCard }    from '../components/ui/StatCard';
import { ProgressBar } from '../components/ui/ProgressBar';
import { GradingAPI }  from '../lib/gradingApi';
import type { GradeVersionResponse, AuditEntry } from '../lib/gradingApi';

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

// ── Confirm Dialog ────────────────────────────────────────────────────────────
function ConfirmDialog({
  action, count, onConfirm, onCancel, loading,
}: {
  action:    'approve' | 'reject';
  count:     number;
  onConfirm: () => void;
  onCancel:  () => void;
  loading:   boolean;
}) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4">
        <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto ${action === 'approve' ? 'bg-green-100 dark:bg-green-900/30' : 'bg-red-100 dark:bg-red-900/30'}`}>
          {action === 'approve'
            ? <CheckCircle2 className="w-6 h-6 text-green-600" />
            : <XCircle      className="w-6 h-6 text-red-600" />}
        </div>
        <div className="text-center">
          <h3 className="text-base font-bold text-neutral-900 dark:text-white">
            {action === 'approve' ? 'Approve Grades?' : 'Reject & Return to Draft?'}
          </h3>
          <p className="text-sm text-neutral-500 mt-1">
            {action === 'approve'
              ? `This will finalize grades for ${count} student${count > 1 ? 's' : ''}. This action is permanent.`
              : `Grades for ${count} student${count > 1 ? 's' : ''} will be returned to draft for TA revision.`}
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onCancel} className="flex-1 justify-center" disabled={loading}>Cancel</Button>
          <Button
            onClick={onConfirm}
            disabled={loading}
            className={`flex-1 justify-center ${action === 'reject' ? 'bg-red-600 hover:bg-red-700' : ''}`}
          >
            {loading
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : action === 'approve' ? 'Yes, Approve' : 'Yes, Reject'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Rollback Modal ────────────────────────────────────────────────────────────
function VersionHistoryModal({
  versions, onRollback, onClose, rolling,
}: {
  versions:   GradeVersionResponse[];
  onRollback: (id: number) => void;
  onClose:    () => void;
  rolling:    number | null;
}) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden">
        <div className="p-5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-neutral-900 dark:text-white">Version History</h2>
            <p className="text-xs text-neutral-400 mt-0.5">{versions.length} versions — click Rollback to restore a previous draft</p>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 text-xl font-bold">×</button>
        </div>
        <div className="overflow-y-auto flex-1 p-4 space-y-2">
          {versions.map(v => (
            <div key={v.id} className="flex items-center justify-between p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-neutral-900 dark:text-white">{v.student_name ?? `#${v.student_id}`}</span>
                  <Badge variant={v.stage === 'final' ? 'success' : v.stage === 'reviewed' ? 'warning' : 'info'}>
                    v{v.version_number} · {v.stage}
                  </Badge>
                </div>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Final: {v.final_grade?.toFixed(1) ?? '—'}% ·
                  {v.created_at ? ` ${new Date(v.created_at).toLocaleString()}` : ''}
                </p>
              </div>
              {/* ✅ ROLLBACK BUTTON */}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onRollback(v.id)}
                disabled={rolling === v.id}
              >
                {rolling === v.id
                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  : <><RotateCcw className="w-3.5 h-3.5" />Rollback</>}
              </Button>
            </div>
          ))}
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
    <Card title="Full Audit Trail" subtitle="Every action by every role — TA → Professor → Admin">
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-red-600" />
        </div>
      ) : logs.length === 0 ? (
        <p className="text-sm text-neutral-400 text-center py-6">No audit records yet</p>
      ) : (
        <div className="space-y-2">
          {shown.map(log => {
            const roleVariant: Record<string, 'success' | 'warning' | 'info'> = {
              admin: 'success', professor: 'warning', ta: 'info',
            };
            let before: string | null = null;
            let after:  string | null = null;
            try {
              if (log.old_value) {
                const o = JSON.parse(log.old_value);
                before = Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(', ');
              }
              if (log.new_value) {
                const n = JSON.parse(log.new_value);
                after = Object.entries(n)
                  .filter(([k]) => k !== 'student_name')
                  .map(([k, v]) => `${k}: ${v}`)
                  .join(', ');
              }
            } catch (_) {}

            return (
              <div key={log.id} className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <Badge variant={roleVariant[log.actor_role] ?? 'info'}>
                        {log.actor_role.toUpperCase()}
                      </Badge>
                      <span className="text-sm font-semibold text-neutral-900 dark:text-white">{log.actor_name}</span>
                      {log.student_name && (
                        <span className="text-xs text-neutral-400">→ {log.student_name}</span>
                      )}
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
            <button
              onClick={() => setExpanded(!expanded)}
              className="w-full text-xs text-red-600 hover:text-red-700 flex items-center justify-center gap-1 py-1"
            >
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

// ── Main Component ────────────────────────────────────────────────────────────
export function AdminGradeApproval() {
  const [reviewed,     setReviewed]     = useState<GradeVersionResponse[]>([]);
  const [finalized,    setFinalized]    = useState<GradeVersionResponse[]>([]);
  const [allVersions,  setAllVersions]  = useState<GradeVersionResponse[]>([]);
  const [auditLogs,    setAuditLogs]    = useState<AuditEntry[]>([]);
  const [selected,     setSelected]     = useState<Set<number>>(new Set());
  const [tab,          setTab]          = useState<'pending' | 'history' | 'audit'>('pending');

  const [loadingR,     setLoadingR]     = useState(false);
  const [loadingF,     setLoadingF]     = useState(false);
  const [loadingA,     setLoadingA]     = useState(false);
  const [approving,    setApproving]    = useState(false);
  const [downloading,  setDownloading]  = useState(false);
  const [rolling,      setRolling]      = useState<number | null>(null);

  const [confirm,      setConfirm]      = useState<{ action: 'approve' | 'reject'; ids: number[] } | null>(null);
  const [showHistory,  setShowHistory]  = useState(false);
  const [successMsg,   setSuccessMsg]   = useState<string | null>(null);
  const [errorMsg,     setErrorMsg]     = useState<string | null>(null);

  const flash = (msg: string, type: 'success' | 'error' = 'success') => {
    type === 'success' ? setSuccessMsg(msg) : setErrorMsg(msg);
    setTimeout(() => { setSuccessMsg(null); setErrorMsg(null); }, 5000);
  };

  const loadReviewed = useCallback(async () => {
    setLoadingR(true);
    try {
      const data = await GradingAPI.getVersions(COURSE_ID, 'reviewed');
      setReviewed(data);
    } catch (e) { console.error(e); }
    finally { setLoadingR(false); }
  }, []);

  const loadFinalized = useCallback(async () => {
    setLoadingF(true);
    try {
      const data = await GradingAPI.getVersions(COURSE_ID, 'final');
      setFinalized(data);
    } catch (e) { console.error(e); }
    finally { setLoadingF(false); }
  }, []);

  const loadAllVersions = useCallback(async () => {
    try {
      const data = await GradingAPI.getVersions(COURSE_ID);
      setAllVersions(data);
    } catch (e) { console.error(e); }
  }, []);

  const loadAudit = useCallback(async () => {
    setLoadingA(true);
    try {
      const res = await GradingAPI.getAuditTrail(COURSE_ID, undefined, 200);
      setAuditLogs(res.logs);
    } catch (e) { console.error(e); }
    finally { setLoadingA(false); }
  }, []);

  useEffect(() => {
    loadReviewed(); loadFinalized(); loadAllVersions(); loadAudit();
  }, [loadReviewed, loadFinalized, loadAllVersions, loadAudit]);

  const toggleSelect = (id: number) => setSelected(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });
  const toggleAll = () => setSelected(
    selected.size === reviewed.length ? new Set() : new Set(reviewed.map(v => v.student_id))
  );

  // ✅ APPROVE / REJECT — goes through confirm dialog first
  const handleConfirm = async () => {
    if (!confirm) return;
    setApproving(true);
    try {
      await GradingAPI.approveGrades({
        student_ids: confirm.ids,
        course_id:   COURSE_ID,
        approved:    confirm.action === 'approve',
      });
      const count = confirm.ids.length;
      flash(
        confirm.action === 'approve'
          ? `${count} grade${count > 1 ? 's' : ''} approved and finalized ✓`
          : `${count} grade${count > 1 ? 's' : ''} returned to draft for revision`
      );
      setSelected(new Set());
      setConfirm(null);
      loadReviewed(); loadFinalized(); loadAllVersions(); loadAudit();
    } catch (e) {
      flash((e as Error).message ?? 'Action failed', 'error');
      setConfirm(null);
    } finally {
      setApproving(false);
    }
  };

  // ✅ ROLLBACK
  const handleRollback = async (versionId: number) => {
    setRolling(versionId);
    try {
      const res = await GradingAPI.rollback(versionId);
      flash(res.message);
      setShowHistory(false);
      loadReviewed(); loadAllVersions(); loadAudit();
    } catch (e) {
      flash((e as Error).message ?? 'Rollback failed', 'error');
    } finally {
      setRolling(null);
    }
  };

  // ✅ DOWNLOAD EXCEL
  const handleDownload = async () => {
    setDownloading(true);
    try {
      await GradingAPI.downloadExcel(COURSE_ID, 'final');
    } catch (e) {
      flash('Failed to download: ' + (e as Error).message, 'error');
    } finally {
      setDownloading(false);
    }
  };

  const avgFinal   = finalized.length
    ? finalized.reduce((s, v) => s + (v.final_grade ?? 0), 0) / finalized.length
    : 0;
  const passing    = finalized.filter(v => (v.final_grade ?? 0) >= 60).length;

  return (
    <div className="space-y-6 p-4 lg:p-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Grade Approval — Admin</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Final approval layer — review professor-submitted grades before they become official records
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {/* ✅ VERSION HISTORY BUTTON */}
          <Button variant="secondary" onClick={() => setShowHistory(true)}>
            <RotateCcw className="w-4 h-4" /> Version History
          </Button>
          {/* ✅ DOWNLOAD FINALIZED EXCEL */}
          <Button variant="secondary" onClick={handleDownload} disabled={downloading}>
            {downloading
              ? <><Loader2 className="w-4 h-4 animate-spin" />Preparing…</>
              : <><Download className="w-4 h-4" />Export Final Grades</>}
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
        <StatCard title="Pending"    value={String(reviewed.length)}      subtitle="Awaiting approval"  icon={ClipboardList} color="red"    />
        <StatCard title="Finalized"  value={String(finalized.length)}     subtitle="All time"           icon={Shield}        color="purple" />
        <StatCard title="Avg Grade"  value={`${avgFinal.toFixed(1)}%`}    subtitle="Finalized batch"    icon={BarChart2}     color="blue"   />
        <StatCard title="Passing"    value={`${passing}/${finalized.length}`} subtitle="≥ 60%"          icon={CheckCircle2}  color="green"  />
      </div>

      {/* Tabs */}
      <div className="flex border-b border-neutral-200 dark:border-neutral-800">
        {([
          ['pending', `Pending (${reviewed.length})`,   <Clock         className="w-4 h-4" />],
          ['history', `Finalized (${finalized.length})`,<Shield        className="w-4 h-4" />],
          ['audit',   'Audit Trail',                    <ClipboardList className="w-4 h-4" />],
        ] as const).map(([id, label, icon]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${tab === id ? 'border-red-600 text-red-600' : 'border-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'}`}
          >
            {icon}{label}
          </button>
        ))}
      </div>

      {/* ── Pending Tab ─────────────────────────────────────────────────── */}
      {tab === 'pending' && (
        <div className="space-y-4">
          {/* Bulk action bar */}
          {selected.size > 0 && (
            <div className="flex items-center gap-3 px-4 py-3 bg-neutral-50 dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 flex-wrap">
              <span className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                {selected.size} selected
              </span>
              {/* ✅ BULK APPROVE BUTTON */}
              <Button size="sm" onClick={() => setConfirm({ action: 'approve', ids: [...selected] })}>
                <CheckCircle2 className="w-3.5 h-3.5" /> Approve Selected
              </Button>
              {/* ✅ BULK REJECT BUTTON */}
              <Button size="sm" variant="danger" onClick={() => setConfirm({ action: 'reject', ids: [...selected] })}>
                <XCircle className="w-3.5 h-3.5" /> Reject Selected
              </Button>
            </div>
          )}

          <Card title="Reviewed Grades — Awaiting Final Approval">
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <p className="text-xs text-neutral-400">
                These grades have been reviewed and adjusted by the professor
              </p>
              {/* ✅ REFRESH BUTTON */}
              <Button variant="secondary" size="sm" onClick={() => { loadReviewed(); loadAudit(); }} disabled={loadingR}>
                {loadingR ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                Refresh
              </Button>
            </div>

            {loadingR && reviewed.length === 0 ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-red-600" />
              </div>
            ) : reviewed.length === 0 ? (
              <div className="text-center py-10">
                <CheckCircle2 className="w-12 h-12 text-green-400 mx-auto mb-3" />
                <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
                  No grades pending approval
                </p>
                <p className="text-xs text-neutral-400 mt-1">
                  All reviewed grades have been processed, or the professor hasn't submitted yet
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-neutral-800">
                      <th className="py-3 px-3">
                        <input type="checkbox"
                          checked={selected.size === reviewed.length && reviewed.length > 0}
                          onChange={toggleAll}
                          className="rounded" />
                      </th>
                      {['Student', 'Attend', 'Quiz', 'Practical', 'Weighted', 'Bonus', 'CW', 'Final Grade', 'Prof Notes', 'Reviewed At', 'Actions'].map(h => (
                        <th key={h} className="text-left py-3 px-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {reviewed.map(v => {
                      const final = v.final_grade ?? 0;
                      return (
                        <tr key={v.student_id}
                          className={`border-b border-neutral-100 dark:border-neutral-800 last:border-0 transition-colors ${selected.has(v.student_id) ? 'bg-red-50/40 dark:bg-red-950/10' : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40'}`}>
                          <td className="py-3 px-3">
                            <input type="checkbox"
                              checked={selected.has(v.student_id)}
                              onChange={() => toggleSelect(v.student_id)}
                              className="rounded" />
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center shrink-0">
                                <span className="text-xs font-bold text-red-700 dark:text-red-400">
                                  {(v.student_name ?? 'S').charAt(0).toUpperCase()}
                                </span>
                              </div>
                              <div>
                                <p className="text-sm font-semibold text-neutral-900 dark:text-white whitespace-nowrap">{v.student_name ?? `#${v.student_id}`}</p>
                                <p className="text-xs text-neutral-400">v{v.version_number}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5">
                              <ProgressBar value={v.attendance_rate ?? 0} size="sm" className="w-12" />
                              <span className={`text-xs font-bold ${gradeColor(v.attendance_rate ?? 0)}`}>{(v.attendance_rate ?? 0).toFixed(0)}%</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-sm font-bold">
                            <span className={gradeColor(v.quiz_avg ?? 0)}>{(v.quiz_avg ?? 0).toFixed(1)}%</span>
                          </td>
                          <td className="py-3 px-3 text-sm font-bold">
                            <span className={gradeColor(v.practical_total ?? 0)}>{(v.practical_total ?? 0).toFixed(1)}%</span>
                          </td>
                          <td className="py-3 px-3 text-sm font-bold">
                            <span className={gradeColor(v.weighted_score ?? 0)}>{(v.weighted_score ?? 0).toFixed(1)}%</span>
                          </td>
                          <td className="py-3 px-3">
                            {(v.bonus_marks ?? 0) > 0
                              ? <span className="text-green-600 font-semibold text-xs">+{v.bonus_marks}</span>
                              : <span className="text-neutral-400 text-xs">—</span>}
                          </td>
                          <td className="py-3 px-3">
                            {(v.coursework_marks ?? 0) > 0
                              ? <span className="text-blue-600 font-semibold text-xs">{v.coursework_marks}</span>
                              : <span className="text-neutral-400 text-xs">—</span>}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <span className={`text-base font-bold ${gradeColor(final)}`}>{final.toFixed(1)}%</span>
                              <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${final >= 60 ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                                {letterGrade(final)}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs text-neutral-500 max-w-[120px] truncate">
                            {v.professor_notes || '—'}
                          </td>
                          <td className="py-3 px-3 text-xs text-neutral-400 whitespace-nowrap">
                            {v.reviewed_at ? new Date(v.reviewed_at).toLocaleDateString() : '—'}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1">
                              {/* ✅ APPROVE SINGLE */}
                              <button
                                onClick={() => setConfirm({ action: 'approve', ids: [v.student_id] })}
                                title="Approve"
                                className="p-1.5 rounded-lg bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:hover:bg-green-900/40 text-green-600 transition-colors"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                              {/* ✅ REJECT SINGLE */}
                              <button
                                onClick={() => setConfirm({ action: 'reject', ids: [v.student_id] })}
                                title="Reject & return to draft"
                                className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 text-red-600 transition-colors"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Bulk approve/reject footer */}
            {reviewed.length > 0 && (
              <div className="flex gap-3 mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-800 flex-wrap">
                {/* ✅ APPROVE ALL BUTTON */}
                <Button
                  onClick={() => setConfirm({ action: 'approve', ids: reviewed.map(v => v.student_id) })}
                  className="justify-center"
                >
                  <CheckCircle2 className="w-4 h-4" /> Approve All ({reviewed.length})
                </Button>
                {/* ✅ REJECT ALL BUTTON */}
                <Button
                  variant="danger"
                  onClick={() => setConfirm({ action: 'reject', ids: reviewed.map(v => v.student_id) })}
                  className="justify-center"
                >
                  <XCircle className="w-4 h-4" /> Reject All
                </Button>
                {/* ✅ DOWNLOAD PENDING EXCEL */}
                <Button variant="secondary" onClick={() => GradingAPI.downloadExcel(COURSE_ID, 'reviewed')} className="justify-center">
                  <Download className="w-4 h-4" /> Download Excel
                </Button>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ── History Tab ─────────────────────────────────────────────────── */}
      {tab === 'history' && (
        <Card title="Finalized Grades" subtitle="Officially approved grades — permanent records">
          {loadingF && finalized.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-red-600" />
            </div>
          ) : finalized.length === 0 ? (
            <p className="text-sm text-neutral-400 text-center py-8">No finalized grades yet</p>
          ) : (
            <div className="space-y-2">
              {finalized.map(v => {
                const final = v.final_grade ?? 0;
                return (
                  <div key={v.student_id}
                    className="flex items-center justify-between p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center shrink-0">
                        <span className="text-sm font-bold text-red-700 dark:text-red-400">
                          {(v.student_name ?? 'S').charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-neutral-900 dark:text-white">{v.student_name ?? `#${v.student_id}`}</p>
                        <p className="text-xs text-neutral-400">
                          Approved {v.approved_at ? new Date(v.approved_at).toLocaleDateString() : ''}
                          {v.professor_notes ? ` · ${v.professor_notes}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right hidden sm:block">
                        <p className="text-xs text-neutral-400">
                          Base {(v.weighted_score ?? 0).toFixed(1)}%
                          {(v.bonus_marks ?? 0) > 0 ? ` +${v.bonus_marks} bonus` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-lg font-bold ${gradeColor(final)}`}>{final.toFixed(1)}%</span>
                        <span className={`text-sm font-bold px-2 py-0.5 rounded ${final >= 60 ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                          {letterGrade(final)}
                        </span>
                      </div>
                      <Badge variant="success">Final</Badge>
                    </div>
                  </div>
                );
              })}
              <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800">
                {/* ✅ EXPORT FINAL BUTTON */}
                <Button variant="secondary" onClick={handleDownload} disabled={downloading}>
                  {downloading
                    ? <><Loader2 className="w-4 h-4 animate-spin" />Preparing…</>
                    : <><Download className="w-4 h-4" />Export Final Grades Excel</>}
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* ── Audit Tab ───────────────────────────────────────────────────── */}
      {tab === 'audit' && <AuditTrailPanel logs={auditLogs} loading={loadingA} />}

      {/* ── Modals ──────────────────────────────────────────────────────── */}
      {confirm && (
        <ConfirmDialog
          action={confirm.action}
          count={confirm.ids.length}
          onConfirm={handleConfirm}
          onCancel={() => setConfirm(null)}
          loading={approving}
        />
      )}

      {showHistory && (
        <VersionHistoryModal
          versions={allVersions}
          onRollback={handleRollback}
          onClose={() => setShowHistory(false)}
          rolling={rolling}
        />
      )}
    </div>
  );
}
