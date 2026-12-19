import { CheckCircle2, ClipboardList, Eye, Flag } from 'lucide-react';
import { formatDateReadable } from '../lib/safety.ts';
import type { FeedbackEntry, SavedReport } from '../types/medical.ts';

interface ReviewerPageProps {
  reports: SavedReport[];
  feedbackEntries: FeedbackEntry[];
  onMarkReviewed: (reportId: string) => void;
  onViewReport: (report: SavedReport) => void;
}

export function ReviewerPage({
  reports,
  feedbackEntries,
  onMarkReviewed,
  onViewReport,
}: ReviewerPageProps) {
  const flaggedReports = reports.filter((r) => r.flaggedForReview);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-panel">
      <div className="mb-6 rounded-2xl border border-amber-border bg-amber-soft/75 p-4 text-sm text-ink">
        <strong>Prototype placeholder for clinician review.</strong> In production, this
        queue requires authenticated, MFA-protected clinician accounts, audit logs, and
        approved clinical review protocols.
      </div>

      <div className="mb-8">
        <p className="text-xs font-medium text-teal mb-1">Admin review queue</p>
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
          Flagged reports
        </h1>
        <p className="text-sm sm:text-base text-ink-secondary mt-1">
          Reports with low OCR confidence, missing units, missing reference ranges, or
          unclear sections appear here for prototype verification.
        </p>
      </div>

      {flaggedReports.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-line shadow-card p-10 text-center">
          <ClipboardList
            className="w-10 h-10 text-teal/60 mx-auto mb-3"
            aria-hidden="true"
          />
          <h2 className="font-display text-xl font-medium text-ink mb-1">
            No flagged reports in this queue
          </h2>
          <p className="text-sm text-ink-secondary">
            Any uploaded report with missing fields or low-confidence values for this
            account will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {flaggedReports.map((report) => {
            const title =
              report.modality === 'blood'
                ? report.bloodExtraction?.document_type || 'Blood Report'
                : report.imagingExtraction?.doc_type ||
                  `${report.modality.toUpperCase()} Printed Report`;
            const isReviewed = Boolean(report.reviewedAt);

            return (
              <article
                key={report.id}
                className="bg-surface rounded-2xl border border-line shadow-card p-5 sm:p-6 flex flex-col gap-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="font-display text-xl font-medium text-ink">
                      {title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                      <span className="uppercase font-medium text-ink-secondary">
                        {report.modality}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDateReadable(report.createdAt)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{report.fileName}</span>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium self-start ${
                      isReviewed
                        ? 'bg-sage-soft text-sage border border-sage-border'
                        : 'bg-amber-soft text-amber border border-amber-border'
                    }`}
                  >
                    {isReviewed ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reviewed</span>
                      </>
                    ) : (
                      <>
                        <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Needs review</span>
                      </>
                    )}
                  </span>
                </div>

                <ul className="text-sm text-ink-secondary list-disc pl-5 space-y-1">
                  {report.flagReasons.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line">
                  <span className="text-xs text-ink-muted">
                    {isReviewed && report.reviewedAt
                      ? `Marked reviewed ${new Date(report.reviewedAt).toLocaleString()}`
                      : 'Awaiting prototype review check'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewReport(report)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line-strong bg-surface text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Inspect report</span>
                    </button>
                    {!isReviewed && (
                      <button
                        type="button"
                        onClick={() => onMarkReviewed(report.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal text-white text-xs font-medium hover:bg-teal-hover cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Mark reviewed</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Local feedback notes */}
      {feedbackEntries.length > 0 && (
        <section className="mt-10 pt-8 border-t border-line">
          <h2 className="font-display text-xl font-medium text-ink mb-4">
            Local feedback submitted ({feedbackEntries.length})
          </h2>
          <div className="space-y-3">
            {feedbackEntries.map((entry) => (
              <div
                key={entry.id}
                className="bg-surface rounded-xl border border-line p-4 text-sm"
              >
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-ink-muted mb-1">
                  <span className="font-medium text-ink">{entry.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatDateReadable(entry.createdAt)}
                  </span>
                </div>
                <p className="text-ink-secondary">{entry.message}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
