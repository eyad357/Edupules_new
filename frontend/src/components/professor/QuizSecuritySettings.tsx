// frontend/src/components/professor/QuizSecuritySettings.tsx
// NEW FILE — Drop into QuizBuilderModal as a new tab/section
//
// Usage in QuizBuilderModal:
//   import { QuizSecuritySettings } from './QuizSecuritySettings';
//   <QuizSecuritySettings settings={securitySettings} onChange={setSecuritySettings} />

import { Shield, Info } from 'lucide-react';

export interface QuizSecurityConfig {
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
  warning_message:      string;
}

export const defaultSecurityConfig: QuizSecurityConfig = {
  secure_mode:          false,
  require_fullscreen:   false,
  detect_focus_loss:    true,
  detect_tab_switch:    true,
  block_copy_paste:     true,
  block_right_click:    true,
  block_shortcuts:      true,
  detect_devtools:      true,
  max_violations:       3,
  auto_submit_on_limit: true,
  warning_message:      '',
};

interface Props {
  settings:  QuizSecurityConfig;
  onChange:  (s: QuizSecurityConfig) => void;
}

function Toggle({
  label, description, checked, onChange,
}: { label: string; description?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-neutral-100 dark:border-neutral-800 last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-neutral-900 dark:text-white">{label}</p>
        {description && <p className="text-xs text-neutral-500 mt-0.5">{description}</p>}
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative flex-shrink-0 w-10 h-5 rounded-full transition-colors ${
          checked ? 'bg-red-600' : 'bg-neutral-200 dark:bg-neutral-700'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function QuizSecuritySettings({ settings, onChange }: Props) {
  const set = <K extends keyof QuizSecurityConfig>(key: K, val: QuizSecurityConfig[K]) =>
    onChange({ ...settings, [key]: val });

  return (
    <div className="space-y-5">
      {/* Master toggle */}
      <div className={`p-4 rounded-xl border-2 transition-colors ${
        settings.secure_mode
          ? 'border-red-500 bg-red-50 dark:bg-red-900/10'
          : 'border-neutral-200 dark:border-neutral-800'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
              <Shield className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-neutral-900 dark:text-white">Enable Secure Quiz Mode</p>
              <p className="text-xs text-neutral-500">Activates all monitoring and restrictions below</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => set('secure_mode', !settings.secure_mode)}
            className={`relative w-12 h-6 rounded-full transition-colors ${
              settings.secure_mode ? 'bg-red-600' : 'bg-neutral-200 dark:bg-neutral-700'
            }`}
          >
            <span className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
              settings.secure_mode ? 'translate-x-6' : ''
            }`} />
          </button>
        </div>
      </div>

      {/* Sub-settings — disabled when master is off */}
      <fieldset disabled={!settings.secure_mode} className={!settings.secure_mode ? 'opacity-50 pointer-events-none' : ''}>

        {/* Fullscreen */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 mb-4">
          <h3 className="text-xs font-semibold uppercase text-neutral-400 py-2.5">Fullscreen</h3>
          <Toggle
            label="Require Fullscreen"
            description="Student must enter fullscreen before the quiz starts"
            checked={settings.require_fullscreen}
            onChange={v => set('require_fullscreen', v)}
          />
        </div>

        {/* Detection */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 mb-4">
          <h3 className="text-xs font-semibold uppercase text-neutral-400 py-2.5">Detection</h3>
          <Toggle
            label="Tab Switch Detection"
            description="Log when the student switches to another tab or window"
            checked={settings.detect_tab_switch}
            onChange={v => set('detect_tab_switch', v)}
          />
          <Toggle
            label="Focus Loss Detection"
            description="Log window blur and minimize events"
            checked={settings.detect_focus_loss}
            onChange={v => set('detect_focus_loss', v)}
          />
          <Toggle
            label="Developer Tools Detection"
            description="Heuristic detection when browser dev panel is open"
            checked={settings.detect_devtools}
            onChange={v => set('detect_devtools', v)}
          />
        </div>

        {/* Blocking */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 mb-4">
          <h3 className="text-xs font-semibold uppercase text-neutral-400 py-2.5">Blocking</h3>
          <Toggle
            label="Block Copy & Paste"
            description="Prevent clipboard access during the quiz"
            checked={settings.block_copy_paste}
            onChange={v => set('block_copy_paste', v)}
          />
          <Toggle
            label="Block Right-Click"
            description="Disable context menu"
            checked={settings.block_right_click}
            onChange={v => set('block_right_click', v)}
          />
          <Toggle
            label="Block Keyboard Shortcuts"
            description="Prevents Ctrl+C, F12, Ctrl+U, and similar shortcuts"
            checked={settings.block_shortcuts}
            onChange={v => set('block_shortcuts', v)}
          />
        </div>

        {/* Violation policy */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 mb-4">
          <h3 className="text-xs font-semibold uppercase text-neutral-400 py-2.5">Violation Policy</h3>

          <div className="py-3 border-b border-neutral-100 dark:border-neutral-800">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-neutral-900 dark:text-white">
                Maximum Allowed Violations
              </p>
              <span className="text-sm font-bold text-red-600">{settings.max_violations}</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={settings.max_violations}
              onChange={e => set('max_violations', Number(e.target.value))}
              className="w-full accent-red-600"
            />
            <div className="flex justify-between text-xs text-neutral-400 mt-1">
              <span>1 (strict)</span>
              <span>10 (lenient)</span>
            </div>
          </div>

          <Toggle
            label="Auto-Submit When Limit Reached"
            description="Automatically submit and lock the quiz when violations exceed the limit"
            checked={settings.auto_submit_on_limit}
            onChange={v => set('auto_submit_on_limit', v)}
          />
        </div>

        {/* Custom warning message */}
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
          <div className="flex items-center gap-2 mb-3">
            <h3 className="text-xs font-semibold uppercase text-neutral-400">Custom Warning Message</h3>
            <Info className="w-3.5 h-3.5 text-neutral-400" />
          </div>
          <textarea
            rows={3}
            value={settings.warning_message}
            onChange={e => set('warning_message', e.target.value)}
            placeholder="Leave blank to use the default message shown to students before the quiz starts…"
            className="w-full text-sm px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 resize-none focus:outline-none focus:ring-2 focus:ring-red-500/30"
          />
        </div>

      </fieldset>
    </div>
  );
}
