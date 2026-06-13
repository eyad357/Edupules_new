// frontend/src/components/quiz/SecureQuizWarningDialog.tsx
// NEW FILE — Warning modal student must acknowledge before a secure quiz begins

import { useState } from 'react';
import {
  Shield, Maximize2, EyeOff, MousePointerClick, Keyboard,
  AlertTriangle, CheckCircle, X,
} from 'lucide-react';
import type { SecuritySettings } from '../../hooks/useAntiCheat';

interface Props {
  quizTitle:  string;
  settings:   SecuritySettings;
  onAccept:   () => void;
  onDecline:  () => void;
}

export function SecureQuizWarningDialog({ quizTitle, settings, onAccept, onDecline }: Props) {
  const [checked, setChecked] = useState(false);

  const rules: { icon: React.ReactNode; label: string; active: boolean }[] = [
    {
      icon:   <Maximize2 className="w-4 h-4" />,
      label:  'Fullscreen mode is required. Exiting fullscreen counts as a violation.',
      active: settings.require_fullscreen,
    },
    {
      icon:   <EyeOff className="w-4 h-4" />,
      label:  'Switching tabs or minimising the window is detected and logged.',
      active: settings.detect_tab_switch || settings.detect_focus_loss,
    },
    {
      icon:   <MousePointerClick className="w-4 h-4" />,
      label:  'Copy, paste, and right-click are disabled during the quiz.',
      active: settings.block_copy_paste || settings.block_right_click,
    },
    {
      icon:   <Keyboard className="w-4 h-4" />,
      label:  'Common keyboard shortcuts (Ctrl+C, F12, etc.) are blocked.',
      active: settings.block_shortcuts,
    },
    {
      icon:   <AlertTriangle className="w-4 h-4" />,
      label:  'Attempting to open browser developer tools is detected.',
      active: settings.detect_devtools,
    },
  ].filter(r => r.active);

  const customMsg = settings.warning_message;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center gap-3 px-6 py-4 bg-red-600 text-white">
          <Shield className="w-6 h-6 shrink-0" />
          <div>
            <p className="text-sm font-semibold opacity-90">Secure Quiz Mode</p>
            <p className="text-base font-bold">{quizTitle}</p>
          </div>
          <button
            onClick={onDecline}
            className="ml-auto p-1 rounded-lg hover:bg-red-700 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5">

          {/* Custom message or default */}
          <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
            {customMsg ??
              'This quiz is monitored for academic integrity. The following restrictions apply while the quiz is active:'}
          </p>

          {/* Rules list */}
          {rules.length > 0 && (
            <ul className="space-y-2.5">
              {rules.map((r, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="mt-0.5 flex-shrink-0 w-7 h-7 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 flex items-center justify-center">
                    {r.icon}
                  </span>
                  <p className="text-sm text-neutral-700 dark:text-neutral-300">{r.label}</p>
                </li>
              ))}
            </ul>
          )}

          {/* Violation limit callout */}
          <div className="flex items-start gap-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
            <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
            <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
              You are allowed up to <strong>{settings.max_violations}</strong> violation{settings.max_violations !== 1 ? 's' : ''}.
              {settings.auto_submit_on_limit
                ? ' Exceeding this limit will automatically submit your quiz.'
                : ' Violations are recorded and reported to your professor.'}
            </p>
          </div>

          {/* Acknowledgement checkbox */}
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <div
              onClick={() => setChecked(!checked)}
              className={`mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                checked
                  ? 'bg-red-600 border-red-600'
                  : 'border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800'
              }`}
            >
              {checked && <CheckCircle className="w-3.5 h-3.5 text-white" />}
            </div>
            <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              I understand and agree to the academic integrity requirements for this quiz.
            </p>
          </label>
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 pb-6">
          <button
            onClick={onDecline}
            className="flex-1 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onAccept}
            disabled={!checked}
            className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Start Quiz
          </button>
        </div>
      </div>
    </div>
  );
}
