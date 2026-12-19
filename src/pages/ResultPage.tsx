import { useState } from 'react';
import {
  AlertTriangle,
  Download,
  Eye,
  EyeOff,
  Flag,
  MessageSquare,
  Printer,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { ProgressStepper } from '../components/ProgressStepper.tsx';
import {
  ConfidenceBadge,
  NotFoundWarning,
  PrintedRangeStatusBadge,
  RangeStatusBadge,
} from '../components/StatusBadge.tsx';
import {
  SAFETY_COPY,
  evaluateAgainstPrintedRange,
  formatDateReadable,
  maskPatientIdentifier,
} from '../lib/safety.ts';
import { exportReportAsText } from '../lib/storage.ts';
import type { SavedReport } from '../types/medical.ts';

interface ResultPageProps {
  report: SavedReport;
  onOpenFeedback: (reportId: string) => void;
  onDeleteReport: (reportId: string) => void;
}

export function ResultPage({
  report,
  onOpenFeedback,
  onDeleteReport,
}: ResultPageProps) {
  const [revealPatient, setRevealPatient] = useState(false);

  const handleDownloadText = () => {
    const content = exportReportAsText(report);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${report.modality}-report-summary-${report.id}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const isBlood = report.modality === 'blood' && report.bloodExtraction;
  const bloodItems = report.bloodExtraction?.items ?? [];
  const outsideCount = bloodItems.filter(
    (item) => evaluateAgainstPrintedRange(item.value, item.reference_range) === 'outside',
  ).length;

  const rawPatientName = isBlood
    ? report.bloodExtraction?.patient_name
    : report.imagingExtraction?.patient_name;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 print-container animate-panel">
      <ProgressStepper current="result" />

      {/* X-ray / ECG Banner */}
      {!isBlood && (
        <div className="mb-6 rounded-2xl border border-amber-border bg-amber-soft p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm font-medium text-ink">{SAFETY_COPY.imagingBanner}</p>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-surface text-amber border border-amber-border shrink-0">
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{SAFETY_COPY.imagingBadge}</span>
          </span>
        </div>
      )}

      {/* 1. Document details with masked identifier + reveal toggle */}
      <section className="bg-surface rounded-2xl border border-line shadow-card p-6 mb-6 print-break-avoid">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-line">
          <div>
            <p className="text-xs font-medium text-teal mb-1">
              {report.modality === 'blood'
                ? 'Blood report summary'
                : report.modality === 'xray'
                  ? 'X-ray printed report text'
                  : 'ECG printed report text'}
              {report.isMock ? ' · Mock mode demonstration' : ''}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-ink">
              {isBlood
                ? report.bloodExtraction?.document_type || 'Blood Laboratory Report'
                : report.imagingExtraction?.doc_type ||
                  `${report.modality.toUpperCase()} Printed Report`}
            </h1>
          </div>
          <span className="text-xs font-mono text-ink-muted tabular-nums">
            {report.fileName}
          </span>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4 pt-4 text-sm">
          <div>
            <dt className="text-xs text-ink-muted mb-0.5">Report date</dt>
            <dd className="font-medium text-ink">
              {formatDateReadable(
                isBlood
                  ? report.bloodExtraction?.report_date
                  : report.imagingExtraction?.report_date || report.metadata?.reportDate,
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted mb-0.5">
              {isBlood ? 'Laboratory' : 'Facility'}
            </dt>
            <dd className="font-medium text-ink">
              {(isBlood
                ? report.bloodExtraction?.lab_name
                : report.imagingExtraction?.facility ||
                  report.metadata?.facilityName) || 'Not found'}
            </dd>
          </div>
          {!isBlood && (
            <div>
              <dt className="text-xs text-ink-muted mb-0.5">
                {report.modality === 'xray' ? 'Body part / device' : 'Recording / device'}
              </dt>
              <dd className="font-medium text-ink">
                {report.metadata?.bodyPart ||
                  report.metadata?.recordingType ||
                  report.imagingExtraction?.device_name ||
                  'Not found'}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-ink-muted mb-0.5">Patient name</dt>
            <dd className="flex items-center gap-2">
              <span className="font-mono text-sm text-ink">
                {rawPatientName
                  ? revealPatient
                    ? rawPatientName
                    : maskPatientIdentifier(rawPatientName)
                  : 'Not found'}
              </span>
              {rawPatientName && (
                <button
                  type="button"
                  onClick={() => setRevealPatient((v) => !v)}
                  aria-label={revealPatient ? 'Hide patient name' : 'Reveal patient name'}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal hover:underline underline-offset-4 cursor-pointer no-print"
                >
                  {revealPatient ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hide</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reveal</span>
                    </>
                  )}
                </button>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {/* BLOOD REPORT VIEW */}
      {isBlood && report.bloodExtraction && report.bloodExplanation && (
        <>
          {/* 2. Summary Banner */}
          <section className="rounded-2xl border border-teal-border bg-teal-soft p-5 mb-6 space-y-1.5 print-break-avoid">
            <p className="text-base font-medium text-ink">
              We found {bloodItems.length} result{bloodItems.length === 1 ? '' : 's'}.{' '}
              {outsideCount} {outsideCount === 1 ? 'is' : 'are'} outside the lab&apos;s
              stated reference range. This is not a diagnosis.
            </p>
            <p className="text-sm text-ink-secondary">{SAFETY_COPY.resultsReminder}</p>
          </section>

          {/* 3. Results Table */}
          <section className="bg-surface rounded-2xl border border-line shadow-card overflow-hidden mb-6 print-break-avoid">
            <div className="px-6 py-4 border-b border-line">
              <h2 className="font-display text-xl font-medium text-ink">
                Confirmed results
              </h2>
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-muted/70 text-xs text-ink-muted border-b border-line">
                  <tr>
                    <th className="py-3 px-6 font-medium">Test name</th>
                    <th className="py-3 px-4 font-medium">Value</th>
                    <th className="py-3 px-4 font-medium">Unit</th>
                    <th className="py-3 px-4 font-medium">Report reference range</th>
                    <th className="py-3 px-4 font-medium">Source</th>
                    <th className="py-3 px-6 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {bloodItems.map((item) => {
                    const status = evaluateAgainstPrintedRange(
                      item.value,
                      item.reference_range,
                    );
                    return (
                      <tr key={item.id} className="hover:bg-canvas/40">
                        <td className="py-3.5 px-6 font-medium text-ink">
                          {item.test_name || <NotFoundWarning />}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-ink">
                          {item.value || <NotFoundWarning />}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-ink-secondary">
                          {item.unit || <NotFoundWarning />}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-ink-secondary">
                          {item.reference_range || <NotFoundWarning />}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-ink-muted">
                          Page {item.page}
                        </td>
                        <td className="py-3.5 px-6">
                          <RangeStatusBadge status={status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked cards */}
            <div className="md:hidden divide-y divide-line">
              {bloodItems.map((item) => {
                const status = evaluateAgainstPrintedRange(
                  item.value,
                  item.reference_range,
                );
                return (
                  <div key={item.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-ink">
                        {item.test_name || <NotFoundWarning />}
                      </p>
                      <span className="font-mono text-xs text-ink-muted shrink-0">
                        Page {item.page}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
                      <span className="font-mono tabular-nums font-medium text-ink">
                        {item.value || 'Not found'}{' '}
                        <span className="text-ink-muted font-normal">
                          {item.unit || '(unit not found)'}
                        </span>
                      </span>
                      <span className="text-xs text-ink-secondary font-mono tabular-nums">
                        Range: {item.reference_range || 'Not found'}
                      </span>
                    </div>
                    <div>
                      <RangeStatusBadge status={status} compact />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. Plain-language explanations */}
          <section className="mb-6">
            <h2 className="font-display text-2xl font-medium text-ink mb-4">
              Plain-language explanations
            </h2>
            <div className="space-y-4">
              {report.bloodExplanation.items.map((exp, idx) => (
                <article
                  key={`${exp.test_name}-${idx}`}
                  className="bg-surface rounded-2xl border border-line p-5 sm:p-6 shadow-card space-y-2.5 print-break-avoid"
                >
                  <h3 className="font-display text-lg font-medium text-ink">
                    {exp.test_name}
                  </h3>
                  <p className="text-sm text-ink leading-relaxed">{exp.plain_meaning}</p>
                  <p className="text-sm font-medium text-teal leading-relaxed">
                    {exp.status_vs_report_range}
                  </p>
                  <p className="text-sm text-ink-secondary leading-relaxed">
                    {exp.context_note}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* 5. Review Flags */}
          {report.flagReasons.length > 0 && (
            <section className="rounded-2xl border border-amber-border bg-amber-soft/75 p-5 mb-6 print-break-avoid">
              <h2 className="font-display text-lg font-medium text-ink flex items-center gap-2 mb-2">
                <Flag className="w-4 h-4 text-amber shrink-0" aria-hidden="true" />
                <span>Review flags</span>
              </h2>
              <ul className="text-sm text-ink-secondary list-disc pl-6 space-y-1">
                {report.flagReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </section>
          )}

          {/* 6. Questions to ask your doctor */}
          <section className="bg-surface rounded-2xl border border-line shadow-card p-6 mb-6 print-break-avoid">
            <h2 className="font-display text-xl font-medium text-ink mb-3">
              Questions to ask your doctor
            </h2>
            <ol className="space-y-2.5 text-sm text-ink-secondary list-decimal pl-5 leading-relaxed">
              {report.bloodExplanation.questions_for_doctor.map((q, idx) => (
                <li key={idx}>{q}</li>
              ))}
            </ol>
          </section>
        </>
      )}

      {/* X-RAY / ECG PRINTED-TEXT VIEW */}
      {!isBlood && report.imagingExtraction && report.imagingExplanation && (
        <>
          {/* 3. Printed Measurements Table */}
          <section className="bg-surface rounded-2xl border border-line shadow-card overflow-hidden mb-6 print-break-avoid">
            <div className="px-6 py-4 border-b border-line">
              <h2 className="font-display text-xl font-medium text-ink">
                Printed measurements
              </h2>
            </div>

            {report.imagingExtraction.printed_measurements.length === 0 ? (
              <p className="p-6 text-sm text-ink-secondary">
                No printed measurements were found on this document.
              </p>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-surface-muted/70 text-xs text-ink-muted border-b border-line">
                      <tr>
                        <th className="py-3 px-6 font-medium">Measurement</th>
                        <th className="py-3 px-4 font-medium">Value</th>
                        <th className="py-3 px-4 font-medium">Unit</th>
                        <th className="py-3 px-4 font-medium">Printed range</th>
                        <th className="py-3 px-4 font-medium">Confidence</th>
                        <th className="py-3 px-6 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {report.imagingExtraction.printed_measurements.map((m) => {
                        const status = evaluateAgainstPrintedRange(
                          m.value,
                          m.reference_range,
                        );
                        return (
                          <tr key={m.id}>
                            <td className="py-3.5 px-6 font-medium text-ink">
                              {m.name || <NotFoundWarning />}
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-ink">
                              {m.value || <NotFoundWarning />}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-ink-secondary">
                              {m.unit || <NotFoundWarning />}
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-ink-secondary">
                              {m.reference_range || <NotFoundWarning />}
                            </td>
                            <td className="py-3.5 px-4">
                              <ConfidenceBadge level={m.confidence} />
                            </td>
                            <td className="py-3.5 px-6">
                              <PrintedRangeStatusBadge status={status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y divide-line">
                  {report.imagingExtraction.printed_measurements.map((m) => {
                    const status = evaluateAgainstPrintedRange(
                      m.value,
                      m.reference_range,
                    );
                    return (
                      <div key={m.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-ink">
                            {m.name || <NotFoundWarning />}
                          </p>
                          <ConfidenceBadge level={m.confidence} />
                        </div>
                        <p className="text-sm font-mono tabular-nums text-ink">
                          {m.value || 'Not found'} {m.unit || '(unit not found)'}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-ink-secondary">
                          Printed range: {m.reference_range || 'Not found'}
                        </p>
                        <PrintedRangeStatusBadge status={status} />
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          {/* 4. Plain-language explanation of measurements & written report text */}
          <section className="mb-6 space-y-4">
            <h2 className="font-display text-2xl font-medium text-ink">
              Plain-language explanations
            </h2>

            {report.imagingExplanation.measurements.map((m, idx) => (
              <article
                key={`${m.name}-${idx}`}
                className="bg-surface rounded-2xl border border-line p-5 sm:p-6 shadow-card space-y-2 print-break-avoid"
              >
                <h3 className="font-display text-lg font-medium text-ink">{m.name}</h3>
                <p className="text-sm text-ink leading-relaxed">{m.plain_meaning}</p>
                <p className="text-sm font-medium text-teal leading-relaxed">
                  {m.status_vs_report_range}
                </p>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  {m.context_note}
                </p>
              </article>
            ))}

            {/* Exact fallback message when NO written report text exists */}
            {report.imagingExplanation.no_written_text ||
            report.imagingExplanation.text_explanations.length === 0 ? (
              <div className="rounded-2xl border border-amber-border bg-amber-soft p-6 print-break-avoid">
                <p className="text-sm sm:text-base font-medium text-ink leading-relaxed">
                  {SAFETY_COPY.imagingNoWrittenText}
                </p>
              </div>
            ) : (
              <div className="space-y-4 pt-2">
                {report.imagingExplanation.text_explanations.map((sec, idx) => (
                  <article
                    key={`${sec.heading}-${idx}`}
                    className="bg-surface rounded-2xl border border-line p-5 sm:p-6 shadow-card space-y-2 print-break-avoid"
                  >
                    <h3 className="font-display text-lg font-medium text-ink">
                      {sec.heading}
                    </h3>
                    <p className="text-sm text-ink-secondary leading-relaxed">
                      {sec.plain_explanation}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* 5. Questions to ask your doctor */}
          <section className="bg-surface rounded-2xl border border-line shadow-card p-6 mb-6 print-break-avoid">
            <h2 className="font-display text-xl font-medium text-ink mb-3">
              Questions to ask your doctor
            </h2>
            <ol className="space-y-2.5 text-sm text-ink-secondary list-decimal pl-5 leading-relaxed">
              {report.imagingExplanation.questions_for_doctor.map((q, idx) => (
                <li key={idx}>{q}</li>
              ))}
            </ol>
          </section>

          {/* Fixed X-ray/ECG safety copy */}
          <p className="text-xs text-ink-muted mb-6 leading-relaxed">
            {SAFETY_COPY.imagingSafety}
          </p>
        </>
      )}

      {/* 7. Emergency warning section */}
      <section
        role="note"
        aria-label="Emergency care warning"
        className="rounded-2xl border border-emergency-border bg-emergency-soft p-5 sm:p-6 mb-8 flex items-start gap-3 print-break-avoid"
      >
        <ShieldAlert
          className="w-5 h-5 text-emergency shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <h2 className="font-sans text-sm font-semibold text-emergency">
            When to seek emergency care
          </h2>
          <p className="text-sm text-ink leading-relaxed">
            {SAFETY_COPY.emergencyWarning}
          </p>
        </div>
      </section>

      {/* 8. Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line no-print">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadText}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download summary</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-line-strong bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Print / PDF</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenFeedback(report.id)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-line-strong bg-surface text-ink text-sm font-medium hover:bg-surface-muted transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" aria-hidden="true" />
            <span>Give feedback</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onDeleteReport(report.id)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emergency-border bg-surface text-emergency text-sm font-medium hover:bg-emergency-soft transition-colors cursor-pointer"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          <span>Delete this report</span>
        </button>
      </div>
    </div>
  );
}
