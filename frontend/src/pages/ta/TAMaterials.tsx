// src/pages/ta/TAMaterials.tsx
// MERGED: Lab Materials (original, unchanged) + Assignments tab
// TA can create, edit, delete, and view assignments with file upload.

import { useState, useRef, useCallback } from 'react';
import {
  Upload, Download, Trash2, FileText, Video, X,
  ClipboardList, Plus, Edit2, Calendar, Users,
  CheckCircle2, Clock, AlertTriangle, ChevronDown,
  ChevronUp, Eye,
} from 'lucide-react';
import { taMaterials } from '../../lib/taMockData';
import { Card }    from '../../components/ui/Card';
import { Badge }   from '../../components/ui/Badge';
import { Button }  from '../../components/ui/Button';
import { Input }   from '../../components/ui/Input';
import { StatCard } from '../../components/ui/StatCard';
import { cn }      from '../../lib/utils';

// ── Types ─────────────────────────────────────────────────────────────────────
interface Assignment {
  id:           number;
  title:        string;
  description:  string;
  due_date:     string | null;
  file_path:    string | null;
  created_at:   string;
  submission_count: number;
}

// ── Mock assignment data (replaced by real API calls when backend is running) ──
const MOCK_ASSIGNMENTS: Assignment[] = [
  {
    id:          1,
    title:       'Lab Assignment 1 – Linked Lists',
    description: 'Implement a singly linked list with insert, delete, and search operations in C++. Submit a PDF report with your code and output screenshots.',
    due_date:    '2025-07-15T23:59:00',
    file_path:   'assignments/lab1_instructions.pdf',
    created_at:  '2025-07-01T10:00:00',
    submission_count: 12,
  },
  {
    id:          2,
    title:       'Lab Assignment 2 – Binary Search Trees',
    description: 'Build a BST and implement in-order, pre-order, and post-order traversal. Include time complexity analysis.',
    due_date:    '2025-07-22T23:59:00',
    file_path:   null,
    created_at:  '2025-07-08T10:00:00',
    submission_count: 7,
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
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function dueStatus(iso: string | null): 'overdue' | 'soon' | 'ok' {
  if (!iso) return 'ok';
  const diff = new Date(iso).getTime() - Date.now();
  if (diff < 0) return 'overdue';
  if (diff < 3 * 24 * 60 * 60 * 1000) return 'soon';
  return 'ok';
}

const DUE_BADGE: Record<string, string> = {
  overdue: 'bg-red-100 text-red-700',
  soon:    'bg-amber-100 text-amber-700',
  ok:      'bg-green-100 text-green-700',
};
const DUE_LABEL: Record<string, string> = {
  overdue: 'Overdue',
  soon:    'Due Soon',
  ok:      'Open',
};

// ── Sub-component: Assignment Form Modal ─────────────────────────────────────
interface AssignmentFormProps {
  initial?: Partial<Assignment>;
  onClose: () => void;
  onSaved: (a: Assignment) => void;
}

function AssignmentForm({ initial, onClose, onSaved }: AssignmentFormProps) {
  const [title,       setTitle]       = useState(initial?.title       ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [dueDate,     setDueDate]     = useState(
    initial?.due_date ? initial.due_date.slice(0, 16) : ''
  );
  const [file,       setFile]       = useState<File | null>(null);
  const [dragOver,   setDragOver]   = useState(false);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (f: File) => {
    if (f.type !== 'application/pdf') {
      setError('Only PDF files are allowed.');
      return;
    }
    if (f.size > 20 * 1024 * 1024) {
      setError('File must be under 20 MB.');
      return;
    }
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
    if (!title.trim()) { setError('Title is required.'); return; }
    setLoading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('description', description);
      if (dueDate) fd.append('due_date', new Date(dueDate).toISOString());
      if (file) fd.append('file', file);

      let saved: Assignment;
      if (initial?.id) {
        saved = await apiFetch(`/${initial.id}`, { method: 'PUT', body: fd });
      } else {
        saved = await apiFetch('/', { method: 'POST', body: fd });
      }
      onSaved(saved);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save assignment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <Card className="w-full max-w-lg">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-neutral-900 dark:text-white">
            {initial?.id ? 'Edit Assignment' : 'New Assignment'}
          </h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Title */}
          <Input
            label="Assignment Title *"
            placeholder="e.g. Lab Assignment 3 – Graphs"
            value={title}
            onChange={e => setTitle(e.target.value)}
          />

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              Instructions / Description
            </label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={4}
              placeholder="Describe the assignment tasks, requirements, and submission format…"
              className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-700 dark:text-neutral-300 resize-none focus:outline-none focus:ring-2 focus:ring-red-500/20"
            />
          </div>

          {/* Due Date */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              Due Date
            </label>
            <input
              type="datetime-local"
              value={dueDate}
              onChange={e => setDueDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20"
            />
          </div>

          {/* File Upload */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              Assignment PDF {initial?.file_path && '(upload to replace existing)'}
            </label>
            <div
              onClick={() => fileRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={cn(
                'border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors',
                dragOver
                  ? 'border-red-500 bg-red-50 dark:bg-red-950/20'
                  : 'border-neutral-300 dark:border-neutral-700 hover:border-red-400'
              )}
            >
              {file ? (
                <div className="flex items-center justify-center gap-2">
                  <FileText className="w-5 h-5 text-red-600" />
                  <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{file.name}</span>
                  <span className="text-xs text-neutral-400">({(file.size / 1024).toFixed(0)} KB)</span>
                </div>
              ) : (
                <>
                  <Upload className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
                  <p className="text-sm text-neutral-500">Click or drag & drop a PDF here</p>
                  <p className="text-xs text-neutral-400 mt-1">PDF only · max 20 MB</p>
                </>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
            />
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/20 text-red-600 text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <Button variant="secondary" className="flex-1 justify-center" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button className="flex-1 justify-center" onClick={handleSubmit} disabled={loading}>
              {loading
                ? <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Saving…</span>
                : initial?.id ? 'Save Changes' : 'Create Assignment'
              }
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

// ── Sub-component: Assignment Card ───────────────────────────────────────────
interface AssignmentCardProps {
  assignment: Assignment;
  onEdit:   (a: Assignment) => void;
  onDelete: (id: number)    => void;
  onViewSubmissions: (a: Assignment) => void;
}

function AssignmentCard({ assignment: a, onEdit, onDelete, onViewSubmissions }: AssignmentCardProps) {
  const [expanded, setExpanded] = useState(false);
  const status = dueStatus(a.due_date);

  return (
    <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/30 flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5 text-red-600" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-neutral-900 dark:text-white truncate">{a.title}</p>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full', DUE_BADGE[status])}>
                {DUE_LABEL[status]}
              </span>
              {a.due_date && (
                <span className="flex items-center gap-1 text-xs text-neutral-500">
                  <Calendar className="w-3 h-3" /> {formatDue(a.due_date)}
                </span>
              )}
              <span className="flex items-center gap-1 text-xs text-neutral-500">
                <Users className="w-3 h-3" /> {a.submission_count} submitted
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {a.file_path && (
            <a
              href={`/api/v1/assignments/download/${a.file_path}`}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              title="Download PDF"
            >
              <Download className="w-4 h-4 text-neutral-500" />
            </a>
          )}
          <button
            onClick={() => onViewSubmissions(a)}
            className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            title="View submissions"
          >
            <Eye className="w-4 h-4 text-neutral-500" />
          </button>
          <button
            onClick={() => onEdit(a)}
            className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            title="Edit"
          >
            <Edit2 className="w-4 h-4 text-neutral-500" />
          </button>
          <button
            onClick={() => onDelete(a.id)}
            className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
            title="Delete"
          >
            <Trash2 className="w-4 h-4 text-red-400" />
          </button>
          <button
            onClick={() => setExpanded(v => !v)}
            className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            title="Expand"
          >
            {expanded ? <ChevronUp className="w-4 h-4 text-neutral-400" /> : <ChevronDown className="w-4 h-4 text-neutral-400" />}
          </button>
        </div>
      </div>

      {expanded && a.description && (
        <div className="mt-3 p-3 rounded-lg bg-neutral-50 dark:bg-neutral-800 text-sm text-neutral-600 dark:text-neutral-400 whitespace-pre-wrap">
          {a.description}
        </div>
      )}
    </div>
  );
}

// ── Sub-component: Submissions Modal ─────────────────────────────────────────
interface SubmissionsModalProps {
  assignment: Assignment;
  onClose: () => void;
}

interface Submission {
  id: number;
  student_name: string | null;
  student_number: string | null;
  submitted_at: string | null;
  status: string;
  grade: number | null;
  feedback: string | null;
  submission_file: string | null;
}

function SubmissionsModal({ assignment, onClose }: SubmissionsModalProps) {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [gradingId, setGradingId] = useState<number | null>(null);
  const [grade, setGrade]       = useState('');
  const [feedback, setFeedback] = useState('');

  useState(() => {
    apiFetch(`/${assignment.id}/submissions`)
      .then(data => setSubmissions(data as Submission[]))
      .catch(() => setSubmissions([]))
      .finally(() => setLoading(false));
  });

  const submitGrade = async (subId: number) => {
    const fd = new FormData();
    fd.append('grade', grade);
    fd.append('feedback', feedback);
    try {
      await apiFetch(`/${assignment.id}/submissions/${subId}/grade`, { method: 'PUT', body: fd });
      setSubmissions(prev => prev.map(s =>
        s.id === subId ? { ...s, grade: parseFloat(grade), feedback, status: 'reviewed' } : s
      ));
      setGradingId(null);
    } catch {
      alert('Failed to save grade.');
    }
  };

  const STATUS_COLOR: Record<string, string> = {
    submitted: 'bg-green-100 text-green-700',
    late:      'bg-amber-100 text-amber-700',
    reviewed:  'bg-blue-100  text-blue-700',
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <Card className="w-full max-w-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold text-neutral-900 dark:text-white">Submissions</h3>
            <p className="text-sm text-neutral-500">{assignment.title}</p>
          </div>
          <button onClick={onClose}><X className="w-5 h-5 text-neutral-400 hover:text-neutral-600" /></button>
        </div>

        {loading ? (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : submissions.length === 0 ? (
          <div className="text-center py-10 text-neutral-400">
            <Users className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p>No submissions yet.</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            {submissions.map(s => (
              <div key={s.id} className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <p className="text-sm font-semibold text-neutral-900 dark:text-white">{s.student_name ?? '—'}</p>
                    <p className="text-xs text-neutral-500">{s.student_number} · {s.submitted_at ? new Date(s.submitted_at).toLocaleString() : '—'}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full capitalize', STATUS_COLOR[s.status] ?? 'bg-neutral-100 text-neutral-500')}>
                      {s.status}
                    </span>
                    {s.submission_file && (
                      <a href={`/api/v1/assignments/download/${s.submission_file}`} target="_blank" rel="noopener noreferrer">
                        <Download className="w-4 h-4 text-neutral-500 hover:text-neutral-700" />
                      </a>
                    )}
                  </div>
                </div>

                {s.grade !== null && (
                  <p className="text-xs text-neutral-500 mb-1">Grade: <span className="font-bold text-neutral-800 dark:text-white">{s.grade}/100</span> — {s.feedback}</p>
                )}

                {gradingId === s.id ? (
                  <div className="flex items-center gap-2 mt-2">
                    <input
                      type="number" min="0" max="100"
                      value={grade} onChange={e => setGrade(e.target.value)}
                      placeholder="Grade /100"
                      className="w-24 px-2 py-1 text-sm rounded border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800"
                    />
                    <input
                      value={feedback} onChange={e => setFeedback(e.target.value)}
                      placeholder="Feedback (optional)"
                      className="flex-1 px-2 py-1 text-sm rounded border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800"
                    />
                    <Button size="sm" onClick={() => submitGrade(s.id)}>Save</Button>
                    <Button size="sm" variant="secondary" onClick={() => setGradingId(null)}>Cancel</Button>
                  </div>
                ) : (
                  <button
                    onClick={() => { setGradingId(s.id); setGrade(s.grade?.toString() ?? ''); setFeedback(s.feedback ?? ''); }}
                    className="text-xs text-red-600 hover:underline mt-1"
                  >
                    {s.grade !== null ? 'Edit Grade' : 'Add Grade'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export function TAMaterials() {
  const [activeTab, setActiveTab] = useState<'materials' | 'assignments'>('materials');

  // ── Materials state (unchanged) ───────────────────────────────────────────
  const [showUpload, setShowUpload] = useState(false);
  const pdfs   = taMaterials.filter(m => m.type === 'pdf');
  const videos = taMaterials.filter(m => m.type === 'video');
  const weeks  = [...new Set(taMaterials.map(m => m.week))].sort((a, b) => a - b);

  // ── Assignments state ─────────────────────────────────────────────────────
  const [assignments, setAssignments] = useState<Assignment[]>(MOCK_ASSIGNMENTS);
  const [showForm,    setShowForm]    = useState(false);
  const [editTarget,  setEditTarget]  = useState<Assignment | undefined>();
  const [subTarget,   setSubTarget]   = useState<Assignment | undefined>();
  const [apiError,    setApiError]    = useState('');

  const openCreate = () => { setEditTarget(undefined); setShowForm(true); };
  const openEdit   = (a: Assignment) => { setEditTarget(a); setShowForm(true); };

  const handleSaved = (saved: Assignment) => {
    setAssignments(prev => {
      const exists = prev.find(a => a.id === saved.id);
      return exists ? prev.map(a => a.id === saved.id ? saved : a) : [saved, ...prev];
    });
    setShowForm(false);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this assignment and all its submissions?')) return;
    try {
      await apiFetch(`/${id}`, { method: 'DELETE' });
      setAssignments(prev => prev.filter(a => a.id !== id));
    } catch (e: unknown) {
      setApiError(e instanceof Error ? e.message : 'Delete failed.');
    }
  };

  const overdueCount   = assignments.filter(a => dueStatus(a.due_date) === 'overdue').length;
  const openCount      = assignments.filter(a => dueStatus(a.due_date) === 'ok').length;
  const totalSubmitted = assignments.reduce((s, a) => s + a.submission_count, 0);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Lab Materials</h1>
          <p className="text-sm text-neutral-500 mt-0.5">Manuals, recordings, and assignments — organised by week</p>
        </div>
        {activeTab === 'materials' && (
          <Button onClick={() => setShowUpload(true)}>
            <Upload className="w-4 h-4" /> Upload Material
          </Button>
        )}
        {activeTab === 'assignments' && (
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" /> New Assignment
          </Button>
        )}
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 p-1 bg-neutral-100 dark:bg-neutral-800 rounded-xl w-fit">
        {(['materials', 'assignments'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              'px-4 py-1.5 rounded-lg text-sm font-medium transition-all capitalize',
              activeTab === tab
                ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-sm'
                : 'text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
            )}
          >
            {tab === 'materials' ? 'Lab Materials' : 'Assignments'}
          </button>
        ))}
      </div>

      {/* ════════════ LAB MATERIALS TAB ════════════ */}
      {activeTab === 'materials' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="PDFs"          value={pdfs.length}   subtitle="Lab documents"    icon={FileText} color="red"   />
            <StatCard title="Videos"        value={videos.length} subtitle="Screen recordings" icon={Video}    color="blue"  />
            <StatCard title="Weeks Covered" value={weeks.length}  subtitle="of 14 total"       icon={FileText} color="green" />
          </div>

          {[1, 2, 3].map(week => {
            const mats = taMaterials.filter(m => m.week === week);
            return (
              <Card key={week} title={`Week ${week}`} subtitle={`${mats.length} material${mats.length !== 1 ? 's' : ''}`}>
                {mats.length === 0 ? (
                  <p className="text-sm text-neutral-400 text-center py-6">No materials for this week</p>
                ) : (
                  <div className="space-y-2">
                    {mats.map(m => (
                      <div key={m.id} className="flex items-center justify-between p-3 rounded-lg bg-neutral-50 dark:bg-neutral-800">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${m.type === 'video' ? 'bg-blue-100' : 'bg-red-100'}`}>
                            {m.type === 'video'
                              ? <Video    className="w-4 h-4 text-blue-600" />
                              : <FileText className="w-4 h-4 text-red-600"  />
                            }
                          </div>
                          <div>
                            <p className="text-sm font-medium text-neutral-900 dark:text-white">{m.title}</p>
                            <p className="text-xs text-neutral-500">Uploaded {m.uploadedAt}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="info">{m.type.toUpperCase()}</Badge>
                          <button onClick={() => alert(`Downloading ${m.title}…`)} className="p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors">
                            <Download className="w-4 h-4 text-neutral-500" />
                          </button>
                          <button onClick={() => alert(`Deleted ${m.title}`)} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors">
                            <Trash2 className="w-4 h-4 text-red-400" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}

          {/* Upload Material Modal */}
          {showUpload && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <Card className="w-full max-w-md">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-neutral-900 dark:text-white">Upload Material</h3>
                  <button onClick={() => setShowUpload(false)}><X className="w-5 h-5 text-neutral-400 hover:text-neutral-600" /></button>
                </div>
                <div className="space-y-4">
                  <Input label="Title" placeholder="e.g. Lab 4 – Graphs" />
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Week</label>
                    <select className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm focus:outline-none">
                      {Array.from({ length: 14 }, (_, i) => (
                        <option key={i + 1} value={i + 1}>Week {i + 1}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Type</label>
                    <select className="w-full px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm focus:outline-none">
                      <option value="pdf">PDF Document</option>
                      <option value="video">Screen Recording</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div className="border-2 border-dashed border-neutral-300 dark:border-neutral-700 hover:border-red-400 rounded-lg p-8 text-center cursor-pointer transition-colors">
                    <Upload className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
                    <p className="text-sm text-neutral-500">Click to upload or drag & drop</p>
                    <p className="text-xs text-neutral-400 mt-1">PDF, MP4 up to 50MB</p>
                  </div>
                  <div className="flex gap-3">
                    <Button variant="secondary" className="flex-1 justify-center" onClick={() => setShowUpload(false)}>Cancel</Button>
                    <Button className="flex-1 justify-center" onClick={() => { alert('Uploaded!'); setShowUpload(false); }}>Upload</Button>
                  </div>
                </div>
              </Card>
            </div>
          )}
        </>
      )}

      {/* ════════════ ASSIGNMENTS TAB ════════════ */}
      {activeTab === 'assignments' && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="Total Assignments" value={assignments.length} subtitle="Created this semester" icon={ClipboardList} color="red"   />
            <StatCard title="Open"              value={openCount}          subtitle="Accepting submissions"  icon={Clock}         color="green" />
            <StatCard title="Total Submissions" value={totalSubmitted}     subtitle="Across all assignments" icon={CheckCircle2}  color="blue"  />
          </div>

          {/* API error banner */}
          {apiError && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/20 text-red-600 text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {apiError}
              <button onClick={() => setApiError('')} className="ml-auto"><X className="w-4 h-4" /></button>
            </div>
          )}

          {/* Assignment list */}
          {assignments.length === 0 ? (
            <Card>
              <div className="text-center py-16">
                <ClipboardList className="w-16 h-16 text-neutral-300 dark:text-neutral-600 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-neutral-700 dark:text-neutral-300 mb-2">No assignments yet</h3>
                <p className="text-sm text-neutral-400 mb-4">Create your first assignment for students to submit their work.</p>
                <Button onClick={openCreate}><Plus className="w-4 h-4" /> New Assignment</Button>
              </div>
            </Card>
          ) : (
            <Card title="All Assignments" subtitle={`${assignments.length} assignment${assignments.length !== 1 ? 's' : ''}`}>
              <div className="space-y-3">
                {assignments.map(a => (
                  <AssignmentCard
                    key={a.id}
                    assignment={a}
                    onEdit={openEdit}
                    onDelete={handleDelete}
                    onViewSubmissions={setSubTarget}
                  />
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {/* Modals */}
      {showForm && (
        <AssignmentForm
          initial={editTarget}
          onClose={() => setShowForm(false)}
          onSaved={handleSaved}
        />
      )}
      {subTarget && (
        <SubmissionsModal
          assignment={subTarget}
          onClose={() => setSubTarget(undefined)}
        />
      )}
    </div>
  );
}