import { X } from 'lucide-react';
import { CONSENT_VERSION } from '../lib/safety.ts';

interface PrivacyNoticeModalProps {
  open: boolean;
  onClose: () => void;
}

export function PrivacyNoticeModal({ open, onClose }: PrivacyNoticeModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto bg-surface rounded-2xl border border-line shadow-modal p-6 animate-panel">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-line">
          <div>
            <h2 id="privacy-modal-title" className="text-xl font-semibold text-ink">
              Privacy Notice & Data Handling
            </h2>
            <p className="text-xs text-ink-muted mt-1">
              Consent version {CONSENT_VERSION} · Prototype only
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy notice"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 py-4 text-sm text-ink-secondary leading-relaxed">
          <div>
            <h3 className="font-sans text-sm font-semibold text-ink mb-1">Purpose</h3>
            <p>
              Medical Report Analyzer helps adults read the terminology and printed values
              on their own laboratory, X-ray, and ECG documents in plain language.
            </p>
          </div>
          <div>
            <h3 className="font-sans text-sm font-semibold text-ink mb-1">
              What is extracted
            </h3>
            <p>
              For blood reports, printed test names, values, units, reference ranges, lab
              name, report date, and page numbers are extracted. For X-ray and ECG files,
              only printed text and printed measurements are extracted; images and
              waveforms are never interpreted for findings.
            </p>
          </div>
          <div>
            <h3 className="font-sans text-sm font-semibold text-ink mb-1">
              What this tool does NOT do
            </h3>
            <p>
              It does not diagnose conditions, rule out serious illness, recommend
              treatments, suggest starting or changing medicines, or provide emergency
              triage.
            </p>
          </div>
          <div>
            <h3 className="font-sans text-sm font-semibold text-ink mb-1">
              Storage, retention, and deletion
            </h3>
            <p>
              In this prototype, saved reports, consent records, and feedback are stored
              in your browser&apos;s local storage on this device only, separated by account
              ID. Uploaded files are not permanently stored on a server. You can delete any
              individual report or delete your entire local account and its data at any
              time from the History screen.
            </p>
          </div>
          <div>
            <h3 className="font-sans text-sm font-semibold text-ink mb-1">
              Production note
            </h3>
            <p>
              This prototype is for demonstration only. Any production deployment requires
              a privacy notice reviewed by legal counsel, server-side encryption, formal
              retention policies, and regulatory review.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-line flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
