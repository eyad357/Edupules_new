// frontend/src/hooks/useAntiCheat.ts
// NEW FILE — Core anti-cheating hook used by StudentQuizzes during a live quiz
//
// Usage:
//   const ac = useAntiCheat({ quizId, studentId, settings, onAutoSubmit });
//   ac.startMonitoring();   // call after student acknowledges warning
//   ac.stopMonitoring();    // call on submit / component unmount

import { useCallback, useEffect, useRef, useState } from 'react';

export type ViolationType =
  | 'tab_switch'
  | 'focus_loss'
  | 'window_blur'
  | 'fullscreen_exit'
  | 'copy'
  | 'paste'
  | 'right_click'
  | 'shortcut'
  | 'devtools';

export interface SecuritySettings {
  secure_mode:          boolean;
  require_fullscreen:   boolean;
  detect_focus_loss:    boolean;
  detect_tab_switch:    boolean;
  block_copy_paste:     boolean;
  block_right_click:    boolean;
  block_shortcuts:      boolean;
  detect_devtools:      boolean;
  max_violations:       number;
  auto_submit_on_limit: boolean;
  warning_message:      string | null;
}

export interface ViolationEvent {
  type:      ViolationType;
  count:     number;
  message:   string;
  severity:  'warning' | 'high' | 'critical';
  timestamp: string;
}

interface UseAntiCheatOptions {
  quizId:       number | string;
  studentId:    number | string;
  settings:     SecuritySettings;
  onAutoSubmit: () => void;
  onViolation?: (event: ViolationEvent) => void;
}

export interface AntiCheatState {
  violationCount:   number;
  isFullscreen:     boolean;
  lastViolation:    ViolationEvent | null;
  sessionId:        number | null;
  terminated:       boolean;
}

const API_BASE = '/api/v1/quiz-security';

export function useAntiCheat({
  quizId,
  studentId,
  settings,
  onAutoSubmit,
  onViolation,
}: UseAntiCheatOptions) {
  const [state, setState] = useState<AntiCheatState>({
    violationCount: 0,
    isFullscreen:   false,
    lastViolation:  null,
    sessionId:      null,
    terminated:     false,
  });

  const activeRef    = useRef(false);
  const countRef     = useRef(0);
  const terminatedRef= useRef(false);
  const devtoolsRef  = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── API helpers ────────────────────────────────────────────────
  const apiLogViolation = useCallback(async (type: ViolationType, meta?: object) => {
    try {
      const res = await fetch(`${API_BASE}/violations/${quizId}`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ student_id: studentId, violation_type: type, metadata: meta ?? {} }),
      });
      if (!res.ok) return;
      const data = await res.json();
      return data as {
        violation_count: number;
        should_terminate: boolean;
        severity: string;
        message: string;
        max_violations: number;
      };
    } catch {
      return undefined;
    }
  }, [quizId, studentId]);

  const apiEndSession = useCallback(async (reason: string) => {
    try {
      await fetch(`${API_BASE}/sessions/${quizId}/end`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ student_id: studentId, reason }),
      });
    } catch { /* swallow */ }
  }, [quizId, studentId]);

  // ── Core violation handler ─────────────────────────────────────
  const recordViolation = useCallback(async (type: ViolationType, meta?: object) => {
    if (!activeRef.current || terminatedRef.current) return;

    countRef.current += 1;
    const localCount = countRef.current;
    const { max_violations, auto_submit_on_limit } = settings;
    const shouldTerminate = localCount >= max_violations && auto_submit_on_limit;
    const severity: ViolationEvent['severity'] =
      shouldTerminate ? 'critical' : localCount >= max_violations - 1 ? 'high' : 'warning';

    const message = shouldTerminate
      ? `Violation limit reached (${localCount}/${max_violations}). Quiz is being submitted.`
      : `Violation #${localCount}: ${type.replace(/_/g, ' ')}`;

    const event: ViolationEvent = {
      type,
      count:     localCount,
      message,
      severity,
      timestamp: new Date().toISOString(),
    };

    setState(prev => ({ ...prev, violationCount: localCount, lastViolation: event }));
    onViolation?.(event);

    // Call API (fire-and-forget, but handle terminate response)
    const apiRes = await apiLogViolation(type, meta);

    if (shouldTerminate || apiRes?.should_terminate) {
      terminatedRef.current = true;
      activeRef.current     = false;
      setState(prev => ({ ...prev, terminated: true }));
      await apiEndSession('auto_submitted');
      stopMonitoring();
      onAutoSubmit();
    }
  }, [settings, onAutoSubmit, onViolation, apiLogViolation, apiEndSession]);

  // ── Individual monitors ────────────────────────────────────────

  const handleVisibilityChange = useCallback(() => {
    if (!settings.detect_tab_switch) return;
    if (document.hidden) recordViolation('tab_switch');
  }, [settings.detect_tab_switch, recordViolation]);

  const handleWindowBlur = useCallback(() => {
    if (!settings.detect_focus_loss) return;
    recordViolation('window_blur');
  }, [settings.detect_focus_loss, recordViolation]);

  const handleCopy = useCallback((e: ClipboardEvent) => {
    if (!settings.block_copy_paste) return;
    e.preventDefault();
    recordViolation('copy');
  }, [settings.block_copy_paste, recordViolation]);

  const handlePaste = useCallback((e: ClipboardEvent) => {
    if (!settings.block_copy_paste) return;
    e.preventDefault();
    recordViolation('paste');
  }, [settings.block_copy_paste, recordViolation]);

  const handleContextMenu = useCallback((e: MouseEvent) => {
    if (!settings.block_right_click) return;
    e.preventDefault();
    recordViolation('right_click');
  }, [settings.block_right_click, recordViolation]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!settings.block_shortcuts) return;
    const blocked = [
      e.ctrlKey && ['c', 'v', 'a', 'u', 's', 'p', 'f'].includes(e.key.toLowerCase()),
      e.key === 'F12',
      e.key === 'PrintScreen',
      e.altKey && e.key === 'Tab',
      e.metaKey,
    ];
    if (blocked.some(Boolean)) {
      e.preventDefault();
      recordViolation('shortcut', { key: e.key, ctrl: e.ctrlKey, alt: e.altKey });
    }
  }, [settings.block_shortcuts, recordViolation]);

  const handleFullscreenChange = useCallback(() => {
    if (!settings.require_fullscreen) return;
    const inFs = !!document.fullscreenElement;
    setState(prev => ({ ...prev, isFullscreen: inFs }));
    if (!inFs && activeRef.current) {
      recordViolation('fullscreen_exit');
    }
  }, [settings.require_fullscreen, recordViolation]);

  // ── DevTools detection (size heuristic) ───────────────────────
  const startDevToolsDetection = useCallback(() => {
    if (!settings.detect_devtools) return;
    let reported = false;
    devtoolsRef.current = setInterval(() => {
      const threshold = 160;
      const widthDiff  = window.outerWidth  - window.innerWidth  > threshold;
      const heightDiff = window.outerHeight - window.innerHeight > threshold;
      if ((widthDiff || heightDiff) && !reported) {
        reported = true;
        recordViolation('devtools', { widthDiff, heightDiff });
        setTimeout(() => { reported = false; }, 5000);
      }
    }, 1000);
  }, [settings.detect_devtools, recordViolation]);

  // ── Fullscreen helper ──────────────────────────────────────────
  const requestFullscreen = useCallback(async () => {
    try {
      await document.documentElement.requestFullscreen();
      setState(prev => ({ ...prev, isFullscreen: true }));
    } catch { /* user may deny */ }
  }, []);

  const exitFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
    } catch { /* swallow */ }
  }, []);

  // ── Start / Stop ───────────────────────────────────────────────
  const startMonitoring = useCallback(() => {
    activeRef.current = true;
    terminatedRef.current = false;

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur',               handleWindowBlur);
    document.addEventListener('copy',             handleCopy        as EventListener);
    document.addEventListener('paste',            handlePaste       as EventListener);
    document.addEventListener('contextmenu',      handleContextMenu as EventListener);
    document.addEventListener('keydown',          handleKeyDown     as EventListener);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    startDevToolsDetection();

    if (settings.require_fullscreen) requestFullscreen();
  }, [
    handleVisibilityChange, handleWindowBlur, handleCopy, handlePaste,
    handleContextMenu, handleKeyDown, handleFullscreenChange,
    startDevToolsDetection, settings.require_fullscreen, requestFullscreen,
  ]);

  const stopMonitoring = useCallback(() => {
    activeRef.current = false;
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('blur',               handleWindowBlur);
    document.removeEventListener('copy',             handleCopy        as EventListener);
    document.removeEventListener('paste',            handlePaste       as EventListener);
    document.removeEventListener('contextmenu',      handleContextMenu as EventListener);
    document.removeEventListener('keydown',          handleKeyDown     as EventListener);
    document.removeEventListener('fullscreenchange', handleFullscreenChange);
    if (devtoolsRef.current) clearInterval(devtoolsRef.current);
    exitFullscreen();
  }, [
    handleVisibilityChange, handleWindowBlur, handleCopy, handlePaste,
    handleContextMenu, handleKeyDown, handleFullscreenChange, exitFullscreen,
  ]);

  // Cleanup on unmount
  useEffect(() => () => { stopMonitoring(); }, [stopMonitoring]);

  return {
    state,
    startMonitoring,
    stopMonitoring,
    requestFullscreen,
    recordViolation,
  };
}
