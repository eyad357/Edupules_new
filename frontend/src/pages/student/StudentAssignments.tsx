// src/pages/student/StudentAssignments.tsx
// NEW: Student Assignment Submission System — EduGuard v1.0
//
// Students can:
//   • Browse all available assignments with due-date status
//   • Download/preview the assignment PDF
//   • Upload their solution PDF (with drag & drop)
//   • Re-upload before the deadline
//   • See submission status: Not Submitted / Submitted / Late / Reviewed
//   • View their grade and TA feedback once reviewed

import { useState, useRef, useCallback, useEffect } from 'react';
import {
  ClipboardList, Calendar, Download, Upload, CheckCircle2,
  Clock, AlertTriangle, FileText, X, RefreshCw, Star,
  MessageSquare, ChevronDown, ChevronUp,
} from 'lucide-react';
import { Card }    from '../../components/ui/Card';
import { Button }  from '../../components/ui/Button';
import { StatCard } from '../../components/ui/StatCard';
import { cn }      from '../../lib/utils';

// ── Types ─────────────────────────────────────────────────────────────────────
interface MySubmission {
  submitted:       boolean;
  id?:             number;
  submission_file?: string | null;
  submitted_at?:   string | null;
  status?:         string;
  grade?:          number | null;
  feedback?:       string | null;
}

interface AssignmentItem {
  id:               number;
  title:            string;
  description:      string | null;
  file_path:        string | null;
  due_date:         string | null;
  uploader_name:    string | null;
  created_at:       string;
  effective_status: string;    // computed: not_submitted | submitted | late | reviewed
  my_submission:    MySubmission | null;
}

// ── Mock data (used when backend is not connected) ────────────────────────────
const MOCK: AssignmentItem[] = [
  {
    id:            1,
    title:         'Lab Assignment 1 – Linked Lists',
    description:   'Implement a singly linked list with insert, delete, and search operations in C++. Submit a PDF report with your code and output screenshots.',
    file_path:     'assignments/lab1_instructions.pdf',
    due_date:      '2025-07-15T23:59:00',
    uploader_name: 'TA Ahmed',
    created_at:    '2025-07-01T10:00:00',
    effective_status: 'submitted',
    my_submission: {
      submitted:       true,
      id:              101,
      submission_file: 'submissions/student1_lab1.pdf',
      submitted_at:    '2025-07-12T14:30:00',
      status:          'reviewed',
      grade:           88,
      feedback:        'Good implementation. Consider adding error handling for edge cases.',
    },
  },
  {
    id:            2,
    title:         'Lab Assignment 2 – Binary Search Trees',
    description:   'Build a BST and implement in-order, pre-order, and post-order traversal. Include time complexity analysis.',
    file_path:     null,
    due_date:      '2025-07-22T23:59:00',
    uploader_name: 'TA Ahmed',
    created_at:    '2025-07-08T10:00:00',
    effective_status: 'not_submitted',
    my_submission: null,
  },
  {
    id:            3,
    title:         'Lab Assignment 3 – Heap & Priority Queues',
    description:   'Implement a min-heap data structure. Compare performance with an array-based approach.',
    file_path:     'assignments/lab3_instructions.pdf',
    due_date:      '2025-06-30T23:59:00',
    uploader_name: 'TA Ahmed',
    created_at:    '2025-06-15T10:00:00',
    effective_status: 'late',
    my_submission: null,
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
const API = '/api/v1/assignments';
const token = () => localStorage.getItem('token') ?? '';

async function apiFetch(path: string, options: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token()}`,
      ...(options.headers as Record<string, string>),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Unknown error' }));
    throw new Error(err.detail ?? 'Request failed');
  }
  return res.status === 204 ? null : res.json();
}

function formatDue(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function daysLeft(iso: string | null): string {
  if (!iso) return '';
  const diff = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
  if (diff < 0) return `${Math.abs(diff)}d overdue`;
  if (diff === 0) return 'Due today!';
  return `${diff}d left`;
}

const STATUS_CONFIG: Record<string, { label: string; icon: React.FC<{ className?: string }>; badge: string; border: string }> = {
  not_submitted: { label: 'Not Submitted', icon: Clock,         badge: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400', border: 'border-neutral-200 dark:border-neutral-700' },
  submitted:     { label: 'Submitted',     icon: CheckCircle2,  badge: 'bg-green-100 text-green-700',  border: 'border-green-200 dark:border-green-900' },
  late:          { label: 'Late',          icon: AlertTriangle, badge: 'bg-amber-100 text-amber-700',  border: 'border-amber-200 dark:border-amber-900' },
  reviewed:      { label: 'Reviewed',      icon: Star,          badge: 'bg-blue-100 text-blue-700',    border: 'border-blue-200 dark:border-blue-900' },
};

// ── Sub-component: Upload area ────────────────────────────────────────────────
interface UploadAreaProps {
  assignmentId: number;
  onSuccess:    (sub: MySubmission) => void;
}

function UploadArea({ assignmentId, onSuccess }: UploadAreaProps) {
  const [file,     setFile]     = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (f: File) => {
    if (f.type !== 'application/pdf') { setError('Only PDF files are allowed.'); return; }
    if (f.size > 20 * 1024 * 1024)   { setError('File must be under 20 MB.');   return; }
    setFile(f);
    setError('');
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }, []);

  const handleSubmit = async () => {
    if (!file) { setError('Please select a PDF file.'); return; }
    setLoading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const result = await apiFetch(`/${assignmentId}/submit`, { method: 'POST', body: fd });
      onSuccess({ submitted: true, ...result });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Upload failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-4 space-y-3">
      <div
        onClick={() => fileRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={cn(
          'border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors',
          dragOver
            ? 'border-red-500 bg-red-50 dark:bg-red-950/20'
            : 'border-neutral-300 dark:border-neutral-700 hover:border-red-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
        )}
      >
        {file ? (
          <div className="flex items-center justify-center gap-2">
            <FileText className="w-5 h-5 text-red-600" />
            <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{file.name}</span>
            <span className="text-xs text-neutral-400">({(file.size / 1024).toFixed(0)} KB)</span>
            <button onClick={e => { e.stopPropagation(); setFile(null); }} className="ml-1 text-neutral-400 hover:text-red-500">
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            <Upload className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
            <p className="text-sm text-neutral-600 dark:text-neutral-400 font-medium">Click or drag & drop your solution</p>
            <p className="text-xs text-neutral-400 mt-1">PDF only · max 20 MB</p>
          </>
        )}
      </div>
      <input ref={fileRef} type="file" accept=".pdf,application/pdf" className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
      />
      {error && (
        <div className="flex items-center gap-2 text-red-600 text-sm">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}
      <Button
        className="w-full justify-center"
        onClick={handleSubmit}
        disabled={loading || !file}
      >
        {loading
          ? <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Uploading…</span>
          : <><Upload className="w-4 h-4" /> Submit Solution</>
        }
      </Button>
    </div>
  );
}

// ── Sub-component: Assignment Card ────────────────────────────────────────────
interface AssignmentCardProps {
  item:      AssignmentItem;
  onUpdated: (updated: AssignmentItem) => void;
}

function AssignmentCard({ item, onUpdated }: AssignmentCardProps) {
  const [expanded,   setExpanded]   = useState(false);
  const [showUpload, setShowUpload] = useState(false);

  const cfg     = STATUS_CONFIG[item.effective_status] ?? STATUS_CONFIG.not_submitted;
  const Icon    = cfg.icon;
  const canSubmit  = item.effective_status !== 'reviewed';
  const hasSubmit  = item.my_submission?.submitted;

  const handleUploadSuccess = (sub: MySubmission) => {
    setShowUpload(false);
    onUpdated({ ...item, effective_status: sub.status ?? 'submitted', my_submission: sub });
  };

  return (
    <div className={cn(
      'rounded-2xl border bg-white dark:bg-neutral-900 transition-shadow hover:shadow-md overflow-hidden',
      cfg.border
    )}>
      {/* Card body */}
      <div className="p-5">
        <div className="flex items-start gap-4">
          {/* Icon */}
          <div className="w-11 h-11 rounded-xl bg-red-100 dark:bg-red-950/30 flex items-center justify-center shrink-0">
            <ClipboardList className="w-6 h-6 text-red-600" />
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <p className="font-semibold text-neutral-900 dark:text-white">{item.title}</p>
              <span className={cn('text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1', cfg.badge)}>
                <Icon className="w-3 h-3" />
                {cfg.label}
              </span>
            </div>

            {/* Meta row */}
            <div className="flex flex-wrap items-center gap-3 mt-1.5">
              {item.due_date && (
                <span className="flex items-center gap-1 text-xs text-neutral-500">
                  <Calendar className="w-3 h-3" />
                  {formatDue(item.due_date)}
                </span>
              )}
              {item.due_date && (
                <span className={cn(
                  'text-xs font-medium',
                  item.effective_status === 'late' || new Date(item.due_date) < new Date()
                    ? 'text-red-500' : 'text-neutral-400'
                )}>
                  {daysLeft(item.due_date)}
                </span>
              )}
              {item.uploader_name && (
                <span className="text-xs text-neutral-400">{item.uploader_name}</span>
              )}
            </div>

            {/* Grade badge */}
            {item.my_submission?.grade !== undefined && item.my_submission.grade !== null && (
              <div className="mt-2 flex items-center gap-2 p-2 rounded-lg bg-blue-50 dark:bg-blue-950/20">
                <Star className="w-4 h-4 text-blue-600" />
                <span className="text-sm font-bold text-blue-700">{item.my_submission.grade}/100</span>
                {item.my_submission.feedback && (
                  <span className="text-xs text-blue-600 truncate">— {item.my_submission.feedback}</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Action row */}
        <div className="flex flex-wrap items-center gap-2 mt-4">
          {/* Download assignment PDF */}
          {item.file_path && (
            <a
              href={`/api/v1/assignments/download/${item.file_path}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Download PDF
            </a>
          )}

          {/* Download submitted file */}
          {hasSubmit && item.my_submission?.submission_file && (
            <a
              href={`/api/v1/assignments/download/${item.my_submission.submission_file}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-green-50 dark:bg-green-950/20 text-green-700 hover:bg-green-100 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" /> My Submission
            </a>
          )}

          {/* Submit / Re-submit button */}
          {canSubmit && (
            <Button
              size="sm"
              variant={hasSubmit ? 'secondary' : 'default'}
              onClick={() => setShowUpload(v => !v)}
            >
              {showUpload ? <X className="w-3.5 h-3.5" /> : hasSubmit ? <><RefreshCw className="w-3.5 h-3.5" /> Re-submit</> : <><Upload className="w-3.5 h-3.5" /> Submit</>}
              {showUpload ? ' Cancel' : ''}
            </Button>
          )}

          {/* Expand description */}
          {item.description && (
            <button
              onClick={() => setExpanded(v => !v)}
              className="ml-auto flex items-center gap-1 text-xs text-neutral-400 hover:text-neutral-600 transition-colors"
            >
              {expanded ? <><ChevronUp className="w-3.5 h-3.5" />Hide details</> : <><ChevronDown className="w-3.5 h-3.5" />View details</>}
            </button>
          )}
        </div>

        {/* Expandable description */}
        {expanded && item.description && (
          <div className="mt-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-sm text-neutral-600 dark:text-neutral-400 whitespace-pre-wrap">
            {item.description}
          </div>
        )}

        {/* Upload area */}
        {showUpload && canSubmit && (
          <UploadArea assignmentId={item.id} onSuccess={handleUploadSuccess} />
        )}

        {/* Feedback section */}
        {item.my_submission?.feedback && item.effective_status === 'reviewed' && (
          <div className="mt-4 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900">
            <div className="flex items-center gap-2 mb-1">
              <MessageSquare className="w-4 h-4 text-blue-600" />
              <p className="text-xs font-semibold text-blue-700">TA Feedback</p>
            </div>
            <p className="text-sm text-blue-800 dark:text-blue-300">{item.my_submission.feedback}</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export function StudentAssignments() {
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [filter,      setFilter]      = useState<'all' | 'pending' | 'submitted' | 'reviewed'>('all');

  useEffect(() => {
    apiFetch('/student/me')
      .then(data => setAssignments(data as AssignmentItem[]))
      .catch(() => setAssignments(MOCK))   // fall back to mock data
      .finally(() => setLoading(false));
  }, []);

  const handleUpdated = (updated: AssignmentItem) => {
    setAssignments(prev => prev.map(a => a.id === updated.id ? updated : a));
  };

  const filtered = assignments.filter(a => {
    if (filter === 'all')       return true;
    if (filter === 'pending')   return a.effective_status === 'not_submitted' || a.effective_status === 'late';
    if (filter === 'submitted') return a.effective_status === 'submitted';
    if (filter === 'reviewed')  return a.effective_status === 'reviewed';
    return true;
  });

  const counts = {
    all:       assignments.length,
    pending:   assignments.filter(a => a.effective_status === 'not_submitted' || a.effective_status === 'late').length,
    submitted: assignments.filter(a => a.effective_status === 'submitted').length,
    reviewed:  assignments.filter(a => a.effective_status === 'reviewed').length,
  };

  const gradedItems = assignments.filter(a => a.my_submission?.grade !== null && a.my_submission?.grade !== undefined);
  const avgGrade = gradedItems.length
    ? Math.round(gradedItems.reduce((s, a) => s + (a.my_submission!.grade as number), 0) / gradedItems.length)
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Assignments</h1>
        <p className="text-sm text-neutral-500 mt-0.5">Lab assignments — submit your solutions before the deadline</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard title="Total"     value={counts.all}       subtitle="Assignments"       icon={ClipboardList} color="red"   />
        <StatCard title="Pending"   value={counts.pending}   subtitle="Not yet submitted" icon={Clock}         color="orange" />
        <StatCard title="Submitted" value={counts.submitted} subtitle="Awaiting review"   icon={CheckCircle2}  color="green" />
        <StatCard title="Avg Grade" value={avgGrade !== null ? `${avgGrade}%` : '—'} subtitle="Across reviewed" icon={Star} color="blue" />
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 p-1 bg-neutral-100 dark:bg-neutral-800 rounded-xl w-fit">
        {(['all', 'pending', 'submitted', 'reviewed'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-sm font-medium transition-all capitalize flex items-center gap-1',
              filter === f
                ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-sm'
                : 'text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
            )}
          >
            {f}
            <span className={cn(
              'text-xs px-1.5 py-0.5 rounded-full',
              filter === f ? 'bg-red-100 text-red-600' : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-500'
            )}>
              {counts[f]}
            </span>
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <div className="text-center py-16">
            <ClipboardList className="w-16 h-16 text-neutral-300 dark:text-neutral-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
              {filter === 'all' ? 'No assignments yet' : `No ${filter} assignments`}
            </h3>
            <p className="text-sm text-neutral-400">
              {filter === 'all' ? 'Your TA has not posted any assignments yet.' : 'Check back later.'}
            </p>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map(item => (
            <AssignmentCard
              key={item.id}
              item={item}
              onUpdated={handleUpdated}
            />
          ))}
        </div>
      )}
    </div>
  );
}
