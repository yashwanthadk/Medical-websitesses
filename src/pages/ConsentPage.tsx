import { useState } from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { ProgressStepper } from '../components/ProgressStepper.tsx';
import { CONSENT_VERSION } from '../lib/safety.ts';
import type { ConsentRecord } from '../types/medical.ts';

interface ConsentPageProps {
  existingConsent: ConsentRecord | null;
  onAccept: (record: ConsentRecord) => void;
}

export function ConsentPage({ existingConsent, onAccept }: ConsentPageProps) {
  const [authorized, setAuthorized] = useState(
    Boolean(existingConsent?.authorizedUpload),
  );
  const [informational, setInformational] = useState(
    Boolean(existingConsent?.informationalUnderstanding),
  );

  const canContinue = authorized && informational;

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canContinue) return;
    onAccept({
      version: CONSENT_VERSION,
      acceptedAt: new Date().toISOString(),
      authorizedUpload: true,
      informationalUnderstanding: true,
    });
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-panel">
      <ProgressStepper current="consent" />

      <div className="mb-6">
        <p className="text-xs font-medium text-teal mb-2">
          Before your first upload · Version {CONSENT_VERSION}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink mb-2">
          Review how this tool works
        </h1>
        <p className="text-sm sm:text-base text-ink-secondary">
          Please read and confirm both statements below before uploading a document.
        </p>
      </div>

      <div className="bg-surface rounded-2xl border border-line shadow-card p-6 sm:p-8 space-y-6">
        <section className="space-y-2">
          <h2 className="font-display text-lg font-medium text-ink">Purpose</h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Medical Report Analyzer is an informational education tool. It helps adults
            understand the terminology, printed numbers, and written notes in their own
            medical reports in plain language so they can have clearer conversations with
            a qualified clinician.
          </p>
        </section>

        <section className="pt-5 border-t border-line space-y-2">
          <h2 className="font-display text-lg font-medium text-ink">What is extracted</h2>
          <ul className="text-sm text-ink-secondary space-y-1.5 list-disc pl-5 leading-relaxed">
            <li>
              <strong>Blood reports:</strong> report date, lab name, patient name (masked
              by default), printed test names, values, units, reference ranges, page
              numbers, and extraction confidence.
            </li>
            <li>
              <strong>X-ray &amp; ECG documents:</strong> report date, facility, device
              name (if printed), printed measurements, and written report text sections.
              X-ray images and ECG waveforms are never read for findings.
            </li>
          </ul>
        </section>

        <section className="pt-5 border-t border-line space-y-2">
          <h2 className="font-display text-lg font-medium text-ink">
            What this tool does NOT do
          </h2>
          <ul className="text-sm text-ink-secondary space-y-1.5 list-disc pl-5 leading-relaxed">
            <li>It does not diagnose any condition or name a disease.</li>
            <li>It does not reassure you that a serious condition is absent.</li>
            <li>
              It does not recommend starting, stopping, or changing any medicine or dose.
            </li>
            <li>It does not replace a doctor and is not an emergency triage service.</li>
          </ul>
        </section>

        <section className="pt-5 border-t border-line space-y-2">
          <h2 className="font-display text-lg font-medium text-ink">
            Storage, retention, and deletion
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            In this prototype, your consent record (version and timestamp), saved report
            summaries, and feedback are stored locally in this browser on this device
            only, isolated under your account ID. You may delete any individual report at
            any time from the Results or History screen, or delete your entire local
            account data from History.
          </p>
        </section>

        <form onSubmit={handleContinue} className="pt-5 border-t border-line space-y-4">
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-line bg-canvas hover:border-teal/40 transition-colors cursor-pointer">
            <input
              type="checkbox"
              checked={authorized}
              onChange={(e) => setAuthorized(e.target.checked)}
              className="mt-1 w-4 h-4 accent-teal shrink-0"
              required
            />
            <span className="text-sm text-ink font-medium leading-relaxed">
              I am the patient or am authorized to upload this document.
            </span>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-line bg-canvas hover:border-teal/40 transition-colors cursor-pointer">
            <input
              type="checkbox"
              checked={informational}
              onChange={(e) => setInformational(e.target.checked)}
              className="mt-1 w-4 h-4 accent-teal shrink-0"
              required
            />
            <span className="text-sm text-ink font-medium leading-relaxed">
              I understand this is informational and not medical advice.
            </span>
          </label>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3">
            <p className="text-xs text-ink-muted flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal shrink-0" aria-hidden="true" />
              <span>Consent version {CONSENT_VERSION} saved with timestamp</span>
            </p>
            <button
              type="submit"
              disabled={!canContinue}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-teal text-white text-sm font-medium hover:bg-teal-hover disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <span>Continue to upload</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
