import { useState } from 'react';
import {
  ArrowRight,
  Download,
  Eye,
  FileText,
  Trash2,
  UserX,
} from 'lucide-react';
import { formatDateReadable } from '../lib/safety.ts';
import { exportReportAsText } from '../lib/storage.ts';
import type { SavedReport, UserSession } from '../types/medical.ts';

interface HistoryPageProps {
  session: UserSession;
  reports: SavedReport[];
  onViewReport: (report: SavedReport) => void;
  onDeleteReport: (reportId: string) => void;
  onStartNew: () => void;
  onDeleteAccount: () => void;
}

export function HistoryPage({
  session,
  reports,
  onViewReport,
  onDeleteReport,
  onStartNew,
  onDeleteAccount,
}: HistoryPageProps) {
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

  const handleExport = (report: SavedReport) => {
    const text = exportReportAsText(report);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${report.modality}-report-${report.id}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-panel">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-medium text-ink-muted mb-1">
            Saved on this device · Account: {session.email}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
            Report history
          </h1>
        </div>
        <button
          type="button"
          onClick={onStartNew}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors self-start sm:self-auto cursor-pointer"
        >
          <span>Analyze another report</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {reports.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-line shadow-card p-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-teal-soft text-teal mx-auto mb-4 flex items-center justify-center">
            <FileText className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-2xl font-medium text-ink mb-2">
            No saved reports yet
          </h2>
          <p className="text-sm text-ink-secondary max-w-md mx-auto mb-6">
            When you confirm and explain a blood report or printed X-ray/ECG text
            document, its summary will appear here on this device only.
          </p>
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal text-white text-sm font-medium hover:bg-teal-hover transition-colors cursor-pointer"
          >
            <span>Start with a blood report</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="bg-surface rounded-2xl border border-line shadow-card overflow-hidden">
          <div className="divide-y divide-line">
            {reports.map((report) => {
              const title =
                report.modality === 'blood'
                  ? report.bloodExtraction?.document_type || 'Blood Report'
                  : report.imagingExtraction?.doc_type ||
                    `${report.modality.toUpperCase()} Printed Report`;
              return (
                <div
                  key={report.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-canvas/50 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <h2 className="font-display text-lg font-medium text-ink truncate">
                      {title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                      <span className="font-medium text-ink-secondary uppercase">
                        {report.modality === 'blood'
                          ? 'Blood report'
                          : report.modality === 'xray'
                            ? 'X-ray (text only)'
                            : 'ECG (text only)'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDateReadable(report.createdAt)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {report.reviewedAt
                          ? 'Reviewer checked'
                          : report.flaggedForReview
                            ? 'Flagged for review'
                            : 'Completed'}
                      </span>
                      {report.isMock && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Mock sample</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onViewReport(report)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-soft text-teal text-xs font-medium hover:bg-teal/15 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport(report)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-line-strong bg-surface text-ink text-xs font-medium hover:bg-surface-muted transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Export</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReport(report.id)}
                      aria-label={`Delete ${title}`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emergency-border bg-surface text-emergency text-xs font-medium hover:bg-emergency-soft transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Account data deletion section */}
      <section className="mt-10 pt-6 border-t border-line">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-sans text-sm font-semibold text-ink">
              {session.isGuest ? 'Clear guest session & data' : 'Delete local account'}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Permanently removes this account&apos;s consent records, saved reports, and
              feedback from this browser.
            </p>
          </div>
          {confirmDeleteAccount ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDeleteAccount(false)}
                className="px-3.5 py-2 rounded-lg border border-line-strong bg-surface text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onDeleteAccount}
                className="px-3.5 py-2 rounded-lg bg-emergency text-white text-xs font-medium hover:opacity-90 cursor-pointer"
              >
                Confirm delete all
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDeleteAccount(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-emergency-border bg-surface text-emergency text-xs font-medium hover:bg-emergency-soft transition-colors self-start sm:self-auto cursor-pointer"
            >
              <UserX className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{session.isGuest ? 'Clear guest data' : 'Delete account'}</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
