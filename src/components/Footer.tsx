import { ShieldAlert } from 'lucide-react';
import { SAFETY_COPY } from '../lib/safety.ts';

interface FooterProps {
  onOpenPrivacy: () => void;
  onOpenFeedback: () => void;
}

export function Footer({ onOpenPrivacy, onOpenFeedback }: FooterProps) {
  return (
    <footer className="mt-auto border-t border-line bg-surface-muted/60 no-print">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-start gap-3 pb-6 border-b border-line">
          <ShieldAlert
            className="w-5 h-5 text-teal shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="text-sm text-ink-secondary leading-relaxed max-w-4xl">
            {SAFETY_COPY.landingAndFooter}
          </p>
        </div>
        <div className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-ink-muted">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium text-ink-secondary">Medical Report Analyzer</span>
            <span aria-hidden="true">·</span>
            <span>Informational prototype</span>
            <span aria-hidden="true">·</span>
            <span>Stored locally on this device</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="hover:text-teal underline-offset-4 hover:underline transition-colors cursor-pointer"
            >
              Privacy notice
            </button>
            <button
              type="button"
              onClick={onOpenFeedback}
              className="hover:text-teal underline-offset-4 hover:underline transition-colors cursor-pointer"
            >
              Share feedback
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
