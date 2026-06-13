// frontend/src/pages/professor/AcademicIntegrity.tsx
// NEW FILE — Professor dashboard: quiz violation monitoring & integrity reports
//
// Add to professor router:
//   { path: 'integrity', element: <AcademicIntegrity /> }
// Add to professor sidebar navigation:
//   { label: 'Academic Integrity', icon: ShieldAlert, path: 'integrity' }

import { useState, useEffect, useCallback } from 'react';
import {
  Shield, AlertTriangle, Download, Search, RefreshCcw,
  Eye, ChevronUp, ChevronDown, Filter,
} from 'lucide-react';
import { cn } from '../../lib/utils';

// ── Types ─────────────────────────────────────────────────────────────────────

interface MonitoringRow {
  session_id:        number;
  student_name:      string;
  student_number:    string;
  quiz_title:        string;
  course_id:         number;
  started_at:        string | null;
  ended_at:          string | null;
  status:            string;
  violation_count:   number;
  fullscreen_exits:  number;
  focus_losses:      number;
  tab_switches:      number;
  copy_attempts:     number;
  paste_attempts:    number;
  right_clicks:      number;
  devtools_attempts: number;
}

type SortField = 'student_name' | 'quiz_title' | 'violation_count' | 'started_at' | 'status';
type SortDir   = 'asc' | 'desc';

// ── Mock data (remove when backend is wired) ──────────────────────────────────

const MOCK_DATA: MonitoringRow[] = [
  {
    session_id: 1, student_name: 'Ahmed Al-Rashid', student_number: 'S2021001',
    quiz_title: 'Quiz 1 – Big O Notation', course_id: 1,
    started_at: '2024-10-08T09:31:00Z', ended_at: '2024-10-08T09:48:00Z',
    status: 'submitted', violation_count: 0, fullscreen_exits: 0,
    focus_losses: 0, tab_switches: 0, copy_attempts: 0, paste_attempts: 0,
    right_clicks: 0, devtools_attempts: 0,
  },
  {
    session_id: 2, student_name: 'Sara Khalid', student_number: 'S2021002',
    quiz_title: 'Quiz 1 – Big O Notation', course_id: 1,
    started_at: '2024-10-08T09:30:00Z', ended_at: '2024-10-08T09:51:00Z',
    status: 'auto_submitted', violation_count: 3, fullscreen_exits: 1,
    focus_losses: 1, tab_switches: 1, copy_attempts: 0, paste_attempts: 0,
    right_clicks: 1, devtools_attempts: 0,
  },
  {
    session_id: 3, student_name: 'Omar Hassan', student_number: 'S2021015',
    quiz_title: 'Midterm Quiz', course_id: 2,
    started_at: '2024-10-15T09:05:00Z', ended_at: null,
    status: 'active', violation_count: 1, fullscreen_exits: 0,
    focus_losses: 1, tab_switches: 0, copy_attempts: 0, paste_attempts: 0,
    right_clicks: 0, devtools_attempts: 0,
  },
  {
    session_id: 4, student_name: 'Lina Farouk', student_number: 'S2020088',
    quiz_title: 'Quiz 2 – Memory Management', course_id: 2,
    started_at: '2024-10-10T11:02:00Z', ended_at: '2024-10-10T11:29:00Z',
    status: 'submitted', violation_count: 2, fullscreen_exits: 0,
    focus_losses: 0, tab_switches: 2, copy_attempts: 1, paste_attempts: 1,
    right_clicks: 0, devtools_attempts: 0,
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

const statusVariant: Record<string, string> = {
  active:         'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  submitted:      'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  auto_submitted: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  terminated:     'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400',
};

function riskColor(count: number) {
  if (count === 0) return 'text-green-600';
  if (count === 1) return 'text-amber-600';
  if (count === 2) return 'text-orange-600';
  return 'text-red-600 font-bold';
}

function formatDt(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function exportCSV(rows: MonitoringRow[]) {
  const headers = [
    'Session ID','Student','Student No.','Quiz','Status','Violations',
    'Fullscreen Exits','Focus Losses','Tab Switches','Copies','Pastes',
    'Right Clicks','DevTools','Started','Ended',
  ].join(',');
  const lines = rows.map(r =>
    [
      r.session_id, `"${r.student_name}"`, r.student_number, `"${r.quiz_title}"`,
      r.status, r.violation_count, r.fullscreen_exits, r.focus_losses,
      r.tab_switches, r.copy_attempts, r.paste_attempts, r.right_clicks,
      r.devtools_attempts, r.started_at ?? '', r.ended_at ?? '',
    ].join(',')
  );
  const blob = new Blob([[headers, ...lines].join('\n')], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `integrity-report-${Date.now()}.csv`;
  a.click();
}

// ── Stat card ─────────────────────────────────────────────────────────────────

function StatPill({ label, value, color }: { label: string; value: number | string; color: string }) {
  return (
    <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-5 py-4">
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      <p className="text-xs text-neutral-500 mt-0.5">{label}</p>
    </div>
  );
}

// ── Detail Drawer ─────────────────────────────────────────────────────────────

function DetailDrawer({ row, onClose }: { row: MonitoringRow; onClose: () => void }) {
  const metrics = [
    { label: 'Fullscreen Exits',  value: row.fullscreen_exits  },
    { label: 'Focus Losses',      value: row.focus_losses      },
    { label: 'Tab Switches',      value: row.tab_switches      },
    { label: 'Copy Attempts',     value: row.copy_attempts     },
    { label: 'Paste Attempts',    value: row.paste_attempts    },
    { label: 'Right Clicks',      value: row.right_clicks      },
    { label: 'DevTools Detected', value: row.devtools_attempts },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-white dark:bg-neutral-900 shadow-2xl h-full overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-neutral-900 dark:text-white">Session Detail</h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600">✕</button>
        </div>

        <div className="space-y-1">
          <p className="text-sm font-semibold text-neutral-900 dark:text-white">{row.student_name}</p>
          <p className="text-xs text-neutral-500">{row.student_number}</p>
          <p className="text-xs text-neutral-500">{row.quiz_title}</p>
        </div>

        <div className="flex gap-2 flex-wrap">
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusVariant[row.status] ?? ''}`}>
            {row.status.replace('_', ' ')}
          </span>
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium bg-neutral-100 dark:bg-neutral-800 ${riskColor(row.violation_count)}`}>
            {row.violation_count} violation{row.violation_count !== 1 ? 's' : ''}
          </span>
        </div>

        <div className="text-xs text-neutral-500 space-y-1">
          <div className="flex justify-between">
            <span>Started</span><span>{formatDt(row.started_at)}</span>
          </div>
          <div className="flex justify-between">
            <span>Ended</span><span>{formatDt(row.ended_at)}</span>
          </div>
        </div>

        <div className="border-t border-neutral-100 dark:border-neutral-800 pt-4">
          <p className="text-xs font-semibold text-neutral-500 uppercase mb-3">Violation Breakdown</p>
          <div className="space-y-2">
            {metrics.map(m => (
              <div key={m.label} className="flex items-center justify-between">
                <span className="text-sm text-neutral-700 dark:text-neutral-300">{m.label}</span>
                <span className={`text-sm font-semibold ${m.value > 0 ? riskColor(m.value) : 'text-neutral-400'}`}>
                  {m.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export function AcademicIntegrity() {
  const [rows,       setRows]       = useState<MonitoringRow[]>(MOCK_DATA);
  const [loading,    setLoading]    = useState(false);
  const [search,     setSearch]     = useState('');
  const [statusFilter, setStatus]   = useState('all');
  const [sortField,  setSortField]  = useState<SortField>('started_at');
  const [sortDir,    setSortDir]    = useState<SortDir>('desc');
  const [selected,   setSelected]   = useState<MonitoringRow | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/quiz-security/monitoring', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setRows(data);
      }
    } catch {
      // keep mock data
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Filtering + sorting
  const filtered = rows
    .filter(r => {
      const q = search.toLowerCase();
      const matchSearch = !q || r.student_name.toLowerCase().includes(q) || r.quiz_title.toLowerCase().includes(q) || r.student_number.toLowerCase().includes(q);
      const matchStatus = statusFilter === 'all' || r.status === statusFilter;
      return matchSearch && matchStatus;
    })
    .sort((a, b) => {
      let va: string | number = a[sortField] ?? '';
      let vb: string | number = b[sortField] ?? '';
      if (typeof va === 'string') va = va.toLowerCase();
      if (typeof vb === 'string') vb = vb.toLowerCase();
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('desc'); }
  };

  const SortIcon = ({ field }: { field: SortField }) =>
    sortField === field
      ? sortDir === 'asc' ? <ChevronUp className="w-3 h-3 inline" /> : <ChevronDown className="w-3 h-3 inline" />
      : null;

  // Summary stats
  const totalSessions    = rows.length;
  const autoSubmitted    = rows.filter(r => r.status === 'auto_submitted').length;
  const totalViolations  = rows.reduce((s, r) => s + r.violation_count, 0);
  const activeSessions   = rows.filter(r => r.status === 'active').length;

  const headers: { label: string; field?: SortField; align?: string }[] = [
    { label: 'Student',    field: 'student_name'    },
    { label: 'Quiz',       field: 'quiz_title'      },
    { label: 'Status',     field: 'status'          },
    { label: 'Violations', field: 'violation_count', align: 'text-center' },
    { label: 'FS Exits',   align: 'text-center'     },
    { label: 'Focus Loss', align: 'text-center'     },
    { label: 'Tab Switch', align: 'text-center'     },
    { label: 'Copy/Paste', align: 'text-center'     },
    { label: 'Started',    field: 'started_at'      },
    { label: 'Ended',                                },
    { label: '',                                     },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-red-600" />
            <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Academic Integrity</h1>
          </div>
          <p className="text-neutral-500 dark:text-neutral-400 mt-0.5 text-sm">
            Quiz security monitoring and violation reports
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={fetchData}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800"
          >
            <RefreshCcw className={cn('w-4 h-4', loading && 'animate-spin')} />
            Refresh
          </button>
          <button
            onClick={() => exportCSV(filtered)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatPill label="Total Sessions"    value={totalSessions}   color="text-neutral-900 dark:text-white" />
        <StatPill label="Active Now"        value={activeSessions}  color="text-blue-600"  />
        <StatPill label="Auto-Submitted"    value={autoSubmitted}   color="text-red-600"   />
        <StatPill label="Total Violations"  value={totalViolations} color="text-amber-600" />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search student or quiz…"
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-red-500/20"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-neutral-400" />
          <select
            value={statusFilter}
            onChange={e => setStatus(e.target.value)}
            className="text-sm px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="submitted">Submitted</option>
            <option value="auto_submitted">Auto-Submitted</option>
            <option value="terminated">Terminated</option>
          </select>
        </div>
        <p className="text-xs text-neutral-400">{filtered.length} session{filtered.length !== 1 ? 's' : ''}</p>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-100 dark:border-neutral-800">
                {headers.map((h, i) => (
                  <th
                    key={i}
                    onClick={() => h.field && toggleSort(h.field)}
                    className={cn(
                      'px-4 py-3 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase',
                      h.align ?? 'text-left',
                      h.field && 'cursor-pointer hover:text-neutral-700 dark:hover:text-neutral-200 select-none',
                    )}
                  >
                    {h.label} {h.field && <SortIcon field={h.field} />}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-50 dark:divide-neutral-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={headers.length} className="text-center py-12 text-neutral-400 text-sm">
                    No sessions found
                  </td>
                </tr>
              ) : filtered.map(row => (
                <tr key={row.session_id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-neutral-900 dark:text-white">{row.student_name}</p>
                    <p className="text-xs text-neutral-500">{row.student_number}</p>
                  </td>
                  <td className="px-4 py-3 text-neutral-700 dark:text-neutral-300 max-w-[180px] truncate">{row.quiz_title}</td>
                  <td className="px-4 py-3">
                    <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', statusVariant[row.status] ?? 'bg-neutral-100 text-neutral-600')}>
                      {row.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className={cn('px-4 py-3 text-center font-bold', riskColor(row.violation_count))}>
                    {row.violation_count}
                    {row.violation_count > 0 && <AlertTriangle className="w-3 h-3 inline ml-1" />}
                  </td>
                  <td className="px-4 py-3 text-center text-neutral-600 dark:text-neutral-400">{row.fullscreen_exits}</td>
                  <td className="px-4 py-3 text-center text-neutral-600 dark:text-neutral-400">{row.focus_losses}</td>
                  <td className="px-4 py-3 text-center text-neutral-600 dark:text-neutral-400">{row.tab_switches}</td>
                  <td className="px-4 py-3 text-center text-neutral-600 dark:text-neutral-400">{row.copy_attempts + row.paste_attempts}</td>
                  <td className="px-4 py-3 text-xs text-neutral-500 whitespace-nowrap">{formatDt(row.started_at)}</td>
                  <td className="px-4 py-3 text-xs text-neutral-500 whitespace-nowrap">{formatDt(row.ended_at)}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setSelected(row)}
                      className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                    >
                      <Eye className="w-4 h-4 text-neutral-400 hover:text-red-600" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail drawer */}
      {selected && <DetailDrawer row={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
