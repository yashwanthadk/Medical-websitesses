import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Droplets,
  FileText,
  ScanLine,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { Modality } from '../types/medical.ts';
import { SAFETY_COPY } from '../lib/safety.ts';

interface LandingPageProps {
  onStartModality: (modality: Modality) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_clinical_editorial_1797661654206.jpg';

export function LandingPage({ onStartModality }: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="animate-panel">
      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-12 sm:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-teal mb-4">
              Plain-language report education · Informational only
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-medium text-ink leading-[1.12] tracking-tight mb-5">
              Understand your medical report in plain language.
            </h1>
            <p className="text-base sm:text-lg text-ink-secondary leading-relaxed max-w-xl mb-8">
              Upload your blood panel, or the printed text from an X-ray or ECG report.
              Review every extracted value line by line, then read simple explanations and
              questions to bring to your doctor. This tool does not diagnose conditions,
              interpret X-ray or ECG images, or recommend treatment.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                type="button"
                onClick={() => onStartModality('blood')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-teal text-white text-sm sm:text-base font-medium hover:bg-teal-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-card"
              >
                <span>Start with a blood report.</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('report-types');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex items-center justify-center px-5 py-3.5 rounded-xl border border-line-strong bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                See supported reports
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="relative w-full rounded-2xl overflow-hidden border border-line bg-surface-muted shadow-card min-h-[260px] sm:min-h-[340px]">
              {heroImgFailed ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-teal-soft via-surface-muted to-canvas">
                  <FileText className="w-12 h-12 text-teal/60 mb-3" aria-hidden="true" />
                  <p className="font-display text-lg text-ink">
                    Calm, transparent report reading
                  </p>
                  <p className="text-sm text-ink-secondary mt-1 max-w-xs">
                    Verify extracted figures against your original report before viewing
                    plain-language context.
                  </p>
                </div>
              ) : (
                <img
                  src={HERO_IMAGE}
                  alt="A printed laboratory report resting on a calm travertine desk beside reading glasses in natural morning light"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Modality Cards */}
      <section
        id="report-types"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-line"
      >
        <div className="max-w-2xl mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-ink mb-2">
            Choose your report type
          </h2>
          <p className="text-sm sm:text-base text-ink-secondary">
            Every workflow asks you to verify what was read from the page before showing
            any explanation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Blood Report */}
          <article className="flex flex-col bg-surface rounded-2xl border border-line p-6 shadow-card hover:border-teal/40 transition-colors">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-teal-soft text-teal flex items-center justify-center">
                <Droplets className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-sage">Available</span>
            </div>
            <h3 className="font-display text-xl font-medium text-ink mb-2">
              Blood Report
            </h3>
            <p className="text-sm text-ink-secondary leading-relaxed mb-6 flex-1">
              Extract test names, printed values, units, reference ranges, and page
              sources. Review low-confidence rows, then read plain-language explanations
              and doctor discussion questions.
            </p>
            <button
              type="button"
              onClick={() => onStartModality('blood')}
              className="inline-flex items-center justify-between w-full px-4 py-2.5 rounded-lg bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors cursor-pointer"
            >
              <span>Analyze blood report</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </article>

          {/* X-ray */}
          <article className="flex flex-col bg-surface rounded-2xl border border-line p-6 shadow-card hover:border-line-strong transition-colors">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-surface-muted text-ink-secondary flex items-center justify-center">
                <ScanLine className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-amber">Printed text only</span>
            </div>
            <h3 className="font-display text-xl font-medium text-ink mb-2">X-ray</h3>
            <p className="text-xs text-ink-muted mb-3">{SAFETY_COPY.imagingBadge}</p>
            <p className="text-sm text-ink-secondary leading-relaxed mb-6 flex-1">
              Reads and explains only the written report text and printed measurements on
              your document. It never reads the X-ray image itself for findings.
            </p>
            <button
              type="button"
              onClick={() => onStartModality('xray')}
              className="inline-flex items-center justify-between w-full px-4 py-2.5 rounded-lg border border-line-strong bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors cursor-pointer"
            >
              <span>Read printed X-ray text</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </article>

          {/* ECG */}
          <article className="flex flex-col bg-surface rounded-2xl border border-line p-6 shadow-card hover:border-line-strong transition-colors">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-surface-muted text-ink-secondary flex items-center justify-center">
                <Activity className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium text-amber">Printed text only</span>
            </div>
            <h3 className="font-display text-xl font-medium text-ink mb-2">ECG</h3>
            <p className="text-xs text-ink-muted mb-3">{SAFETY_COPY.imagingBadge}</p>
            <p className="text-sm text-ink-secondary leading-relaxed mb-6 flex-1">
              Reads and explains only printed measurements (such as heart rate, PR, QRS,
              QT/QTc) and written summary notes. It never interprets the ECG waveform.
            </p>
            <button
              type="button"
              onClick={() => onStartModality('ecg')}
              className="inline-flex items-center justify-between w-full px-4 py-2.5 rounded-lg border border-line-strong bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors cursor-pointer"
            >
              <span>Read printed ECG text</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </article>
        </div>
      </section>

      {/* How It Protects You */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-line">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2">
            <p className="font-mono text-xs text-ink-muted tabular-nums">01</p>
            <h3 className="font-display text-lg font-medium text-ink flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-teal shrink-0" aria-hidden="true" />
              <span>You verify every line</span>
            </h3>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Missing units or ranges are explicitly marked &ldquo;Not found&rdquo; and
              never filled in silently. Low-confidence items require your confirmation
              before any explanation is created.
            </p>
          </div>
          <div className="space-y-2">
            <p className="font-mono text-xs text-ink-muted tabular-nums">02</p>
            <h3 className="font-display text-lg font-medium text-ink flex items-center gap-2">
              <FileText className="w-4 h-4 text-teal shrink-0" aria-hidden="true" />
              <span>Grounded in your report only</span>
            </h3>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Comparisons use strictly the reference range printed on your own document.
              When a range is missing, the tool clearly states it cannot determine status
              from the report.
            </p>
          </div>
          <div className="space-y-2">
            <p className="font-mono text-xs text-ink-muted tabular-nums">03</p>
            <h3 className="font-display text-lg font-medium text-ink flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal shrink-0" aria-hidden="true" />
              <span>Local-first prototype control</span>
            </h3>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Patient identifiers are masked by default. Saved report history stays on
              this device only, separated per account, with one-click deletion anytime.
            </p>
          </div>
        </div>
      </section>

      {/* Landing Safety Notice (verbatim) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14">
        <div className="rounded-2xl border border-teal-border bg-teal-soft/70 p-6">
          <p className="text-sm font-medium text-ink mb-1">Important safety notice</p>
          <p className="text-sm text-ink-secondary leading-relaxed">
            {SAFETY_COPY.landingAndFooter}
          </p>
        </div>
      </section>
    </div>
  );
}
