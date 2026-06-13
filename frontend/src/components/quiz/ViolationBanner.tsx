// frontend/src/components/quiz/ViolationBanner.tsx
// NEW FILE — In-quiz banner shown after each violation

import { AlertTriangle, AlertOctagon, X } from 'lucide-react';
import type { ViolationEvent } from '../../hooks/useAntiCheat';

interface Props {
  violation:   ViolationEvent | null;
  maxViolations: number;
  onDismiss:   () => void;
}

export function ViolationBanner({ violation, maxViolations, onDismiss }: Props) {
  if (!violation) return null;

  const isCritical = violation.severity === 'critical';
  const isHigh     = violation.severity === 'high';

  const bg = isCritical
    ? 'bg-red-700 border-red-800'
    : isHigh
    ? 'bg-orange-600 border-orange-700'
    : 'bg-amber-500 border-amber-600';

  const Icon = isCritical ? AlertOctagon : AlertTriangle;

  return (
    <div
      className={`fixed top-4 left-1/2 -translate-x-1/2 z-[9998] w-full max-w-xl mx-auto px-4 py-3 rounded-xl border text-white shadow-2xl flex items-start gap-3 ${bg} transition-all`}
      role="alert"
    >
      <Icon className="w-5 h-5 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold">
          {isCritical ? 'Quiz Terminated' : isHigh ? 'Final Warning' : 'Violation Detected'}
        </p>
        <p className="text-xs opacity-90 mt-0.5">{violation.message}</p>
        {!isCritical && (
          <p className="text-xs opacity-75 mt-1">
            {violation.count} / {maxViolations} violations used
          </p>
        )}
      </div>
      {!isCritical && (
        <button onClick={onDismiss} className="p-1 rounded-lg hover:bg-black/20 transition-colors">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
