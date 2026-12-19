import { Clock } from 'lucide-react';
import { SAFETY_COPY } from '../lib/safety.ts';

interface InactivityModalProps {
  open: boolean;
  onContinue: () => void;
  onSignOut: () => void;
}

export function InactivityModal({ open, onContinue, onSignOut }: InactivityModalProps) {
  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="inactivity-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/45 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-sm bg-surface rounded-2xl border border-line shadow-modal p-6 animate-panel">
        <div className="flex items-center gap-3 mb-3">
          <Clock className="w-5 h-5 text-amber shrink-0" aria-hidden="true" />
          <h2 id="inactivity-title" className="text-lg font-semibold text-ink">
            Session timeout
          </h2>
        </div>
        <p className="text-sm text-ink-secondary mb-6">{SAFETY_COPY.inactivityWarning}</p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onSignOut}
            className="px-4 py-2 rounded-lg border border-line-strong text-sm font-medium text-ink hover:bg-surface-muted transition-colors cursor-pointer"
          >
            Sign out
          </button>
          <button
            type="button"
            onClick={onContinue}
            className="px-4 py-2 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors cursor-pointer"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
