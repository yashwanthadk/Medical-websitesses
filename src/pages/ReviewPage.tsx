import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { ProgressStepper } from '../components/ProgressStepper.tsx';
import { ConfidenceBadge, NotFoundWarning } from '../components/StatusBadge.tsx';
import { explainConfirmedData } from '../lib/api.ts';
import {
  SAFETY_COPY,
  bloodItemNeedsConfirmation,
  computeBloodFlagReasons,
  computeImagingFlagReasons,
  imagingMeasurementNeedsConfirmation,
  maskPatientIdentifier,
} from '../lib/safety.ts';
import type {
  ActiveUploadDraft,
  BloodExtractedItem,
  BloodExtractionResult,
  ConfidenceLevel,
  ImagingDocExtractionResult,
  PrintedMeasurement,
  ReportTextSection,
  SavedReport,
} from '../types/medical.ts';

interface ReviewPageProps {
  draft: ActiveUploadDraft;
  ownerId: string;
  onBack: () => void;
  onCompleted: (report: SavedReport) => void;
}

export function ReviewPage({ draft, ownerId, onBack, onCompleted }: ReviewPageProps) {
  const [bloodData, setBloodData] = useState<BloodExtractionResult | null>(
    draft.bloodExtraction ?? null,
  );
  const [imagingData, setImagingData] = useState<ImagingDocExtractionResult | null>(
    draft.imagingExtraction ?? null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Track which flagged items user has explicitly confirmed
  const [confirmedIds, setConfirmedIds] = useState<Record<string, boolean>>({});

  const toggleConfirmed = (id: string) => {
    setConfirmedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const bloodFlaggedIds = useMemo(() => {
    if (!bloodData) return [];
    return bloodData.items
      .filter((item) => bloodItemNeedsConfirmation(item))
      .map((item) => item.id);
  }, [bloodData]);

  const imagingFlaggedIds = useMemo(() => {
    if (!imagingData) return [];
    return imagingData.printed_measurements
      .filter((m) => imagingMeasurementNeedsConfirmation(m))
      .map((m) => m.id);
  }, [imagingData]);

  const unconfirmedBloodCount = bloodFlaggedIds.filter((id) => !confirmedIds[id]).length;
  const unconfirmedImagingCount = imagingFlaggedIds.filter((id) => !confirmedIds[id]).length;

  const canSubmit =
    draft.modality === 'blood'
      ? Boolean(bloodData && bloodData.items.length > 0 && unconfirmedBloodCount === 0)
      : Boolean(imagingData && unconfirmedImagingCount === 0);

  const updateBloodItem = (id: string, patch: Partial<BloodExtractedItem>) => {
    setBloodData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      };
    });
  };

  const addBloodRow = () => {
    const newId = `b-user-${Date.now()}`;
    setBloodData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: [
          ...prev.items,
          {
            id: newId,
            test_name: '',
            value: '',
            unit: null,
            reference_range: null,
            page: 1,
            confidence: 'high',
          },
        ],
      };
    });
  };

  const removeBloodRow = (id: string) => {
    setBloodData((prev) => {
      if (!prev) return prev;
      return { ...prev, items: prev.items.filter((i) => i.id !== id) };
    });
  };

  const updateMeasurement = (id: string, patch: Partial<PrintedMeasurement>) => {
    setImagingData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        printed_measurements: prev.printed_measurements.map((m) =>
          m.id === id ? { ...m, ...patch } : m,
        ),
      };
    });
  };

  const addMeasurement = () => {
    setImagingData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        printed_measurements: [
          ...prev.printed_measurements,
          {
            id: `m-user-${Date.now()}`,
            name: '',
            value: '',
            unit: null,
            reference_range: null,
            confidence: 'high',
          },
        ],
      };
    });
  };

  const removeMeasurement = (id: string) => {
    setImagingData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        printed_measurements: prev.printed_measurements.filter((m) => m.id !== id),
      };
    });
  };

  const updateTextSection = (id: string, patch: Partial<ReportTextSection>) => {
    setImagingData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        report_text_sections: prev.report_text_sections.map((s) =>
          s.id === id ? { ...s, ...patch } : s,
        ),
      };
    });
  };

  const addTextSection = () => {
    setImagingData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        report_text_sections: [
          ...prev.report_text_sections,
          {
            id: `sec-user-${Date.now()}`,
            heading: 'Findings',
            text: '',
          },
        ],
      };
    });
  };

  const removeTextSection = (id: string) => {
    setImagingData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        report_text_sections: prev.report_text_sections.filter((s) => s.id !== id),
      };
    });
  };

  const handleConfirmAndExplain = async () => {
    setError('');
    setSubmitting(true);
    try {
      const now = new Date().toISOString();
      const reportId = `rpt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      if (draft.modality === 'blood' && bloodData) {
        const cleanedExtraction: BloodExtractionResult = {
          ...bloodData,
          items: bloodData.items.map((item) => ({
            ...item,
            test_name: item.test_name?.trim() || null,
            value: item.value?.trim() || null,
            unit: item.unit?.trim() || null,
            reference_range: item.reference_range?.trim() || null,
            userConfirmed: true,
          })),
        };
        const { bloodExplanation } = await explainConfirmedData({
          modality: 'blood',
          isMock: draft.isMock,
          bloodExtraction: cleanedExtraction,
        });
        const flagReasons = computeBloodFlagReasons(cleanedExtraction);
        onCompleted({
          id: reportId,
          ownerId,
          modality: 'blood',
          fileName: draft.fileName,
          fileSizeBytes: draft.fileSizeBytes,
          fileMimeType: draft.fileMimeType,
          createdAt: now,
          updatedAt: now,
          status: 'completed',
          isMock: draft.isMock,
          bloodExtraction: cleanedExtraction,
          bloodExplanation,
          flaggedForReview: flagReasons.length > 0,
          flagReasons,
        });
        return;
      }

      if (imagingData) {
        const cleanedImaging: ImagingDocExtractionResult = {
          ...imagingData,
          printed_measurements: imagingData.printed_measurements.map((m) => ({
            ...m,
            name: m.name?.trim() || null,
            value: m.value?.trim() || null,
            unit: m.unit?.trim() || null,
            reference_range: m.reference_range?.trim() || null,
            userConfirmed: true,
          })),
          report_text_sections: imagingData.report_text_sections
            .map((s) => ({
              ...s,
              heading: s.heading?.trim() || null,
              text: s.text.trim(),
              userConfirmed: true,
            }))
            .filter((s) => s.text.length > 0),
        };
        const { imagingExplanation } = await explainConfirmedData({
          modality: draft.modality,
          isMock: draft.isMock,
          imagingExtraction: cleanedImaging,
        });
        const flagReasons = computeImagingFlagReasons(cleanedImaging);
        onCompleted({
          id: reportId,
          ownerId,
          modality: draft.modality,
          fileName: draft.fileName,
          fileSizeBytes: draft.fileSizeBytes,
          fileMimeType: draft.fileMimeType,
          createdAt: now,
          updatedAt: now,
          status: 'completed',
          isMock: draft.isMock,
          metadata: draft.metadata,
          imagingExtraction: cleanedImaging,
          imagingExplanation,
          flaggedForReview: flagReasons.length > 0,
          flagReasons,
        });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not generate the explanation. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-panel">
      <ProgressStepper current="review" />

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-medium text-teal mb-1">
            {draft.fileName}
            {draft.isMock ? ' · Sample mock extraction' : ''}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
            Review extracted values
          </h1>
          <p className="text-sm sm:text-base text-ink-secondary mt-1 max-w-2xl">
            Check every entry against your original document. Missing fields are shown as
            &ldquo;Not found&rdquo; and never filled in automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-line-strong bg-surface text-sm font-medium text-ink hover:bg-surface-muted self-start sm:self-auto cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Upload different file</span>
        </button>
      </div>

      {/* Imaging banner */}
      {draft.modality !== 'blood' && (
        <div className="mb-6 rounded-2xl border border-amber-border bg-amber-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-ink">{SAFETY_COPY.imagingBanner}</p>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-surface text-amber border border-amber-border shrink-0">
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{SAFETY_COPY.imagingBadge}</span>
          </span>
        </div>
      )}

      {/* Unreadable sections warning */}
      {((bloodData?.unreadable_sections.length ?? 0) > 0 ||
        (imagingData?.unreadable_sections.length ?? 0) > 0) && (
        <div className="mb-6 rounded-xl border border-amber-border bg-amber-soft/70 p-4 space-y-1">
          <p className="text-sm font-semibold text-amber flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Unclear areas noted during document read</span>
          </p>
          <ul className="text-sm text-ink-secondary list-disc pl-6">
            {(bloodData?.unreadable_sections ?? imagingData?.unreadable_sections ?? []).map(
              (sec, idx) => (
                <li key={idx}>{sec}</li>
              ),
            )}
          </ul>
        </div>
      )}

      {/* BLOOD REPORT REVIEW */}
      {draft.modality === 'blood' && bloodData && (
        <div className="space-y-6">
          {/* Document Details */}
          <div className="bg-surface rounded-2xl border border-line p-5 shadow-card grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Report date
              </label>
              <input
                type="text"
                value={bloodData.report_date ?? ''}
                onChange={(e) =>
                  setBloodData({ ...bloodData, report_date: e.target.value || null })
                }
                placeholder="Not found"
                className="w-full rounded-lg border border-line px-3 py-1.5 text-sm text-ink"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Lab name
              </label>
              <input
                type="text"
                value={bloodData.lab_name ?? ''}
                onChange={(e) =>
                  setBloodData({ ...bloodData, lab_name: e.target.value || null })
                }
                placeholder="Not found"
                className="w-full rounded-lg border border-line px-3 py-1.5 text-sm text-ink"
              />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted mb-1">
                Patient name (masked)
              </p>
              <p className="px-3 py-1.5 rounded-lg bg-surface-muted text-sm font-mono text-ink-secondary">
                {maskPatientIdentifier(bloodData.patient_name)}
              </p>
            </div>
          </div>

          {/* Desktop Editable Table */}
          <div className="bg-surface rounded-2xl border border-line shadow-card overflow-hidden">
            <div className="px-5 py-4 border-b border-line flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-medium text-ink">
                  Extracted test rows ({bloodData.items.length})
                </h2>
                {unconfirmedBloodCount > 0 ? (
                  <p className="text-xs text-amber font-medium mt-0.5">
                    {unconfirmedBloodCount} row{unconfirmedBloodCount === 1 ? '' : 's'}{' '}
                    highlighted below need your confirmation before continuing.
                  </p>
                ) : (
                  <p className="text-xs text-sage font-medium mt-0.5">
                    All flagged rows confirmed. Ready to generate explanation.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={addBloodRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line-strong text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add row</span>
              </button>
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-muted/70 text-xs text-ink-muted border-b border-line">
                  <tr>
                    <th className="py-3 px-4 font-medium">Test name</th>
                    <th className="py-3 px-3 font-medium">Value</th>
                    <th className="py-3 px-3 font-medium">Unit</th>
                    <th className="py-3 px-3 font-medium">Reference range</th>
                    <th className="py-3 px-3 font-medium">Page</th>
                    <th className="py-3 px-3 font-medium">Confidence</th>
                    <th className="py-3 px-4 font-medium">Confirm</th>
                    <th className="py-3 px-2" aria-label="Delete row" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {bloodData.items.map((item) => {
                    const needsConfirm = bloodItemNeedsConfirmation(item);
                    const isConfirmed = Boolean(confirmedIds[item.id]);
                    return (
                      <tr
                        key={item.id}
                        className={
                          needsConfirm && !isConfirmed
                            ? 'bg-amber-soft/55'
                            : 'hover:bg-canvas/50'
                        }
                      >
                        <td className="py-3 px-4 min-w-[200px]">
                          <input
                            type="text"
                            aria-label="Test name"
                            value={item.test_name ?? ''}
                            onChange={(e) =>
                              updateBloodItem(item.id, {
                                test_name: e.target.value || null,
                              })
                            }
                            placeholder="Not found"
                            className={`w-full rounded-md border px-2.5 py-1.5 text-sm ${
                              !item.test_name?.trim()
                                ? 'border-amber-border bg-amber-soft text-amber placeholder:text-amber'
                                : 'border-line bg-surface text-ink'
                            }`}
                          />
                          {!item.test_name?.trim() && (
                            <div className="mt-1">
                              <NotFoundWarning />
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 w-28">
                          <input
                            type="text"
                            aria-label="Value"
                            value={item.value ?? ''}
                            onChange={(e) =>
                              updateBloodItem(item.id, { value: e.target.value || null })
                            }
                            placeholder="Not found"
                            className={`w-full rounded-md border px-2.5 py-1.5 text-sm font-mono tabular-nums ${
                              !item.value?.trim()
                                ? 'border-amber-border bg-amber-soft text-amber placeholder:text-amber'
                                : 'border-line bg-surface text-ink'
                            }`}
                          />
                        </td>
                        <td className="py-3 px-3 w-28">
                          <input
                            type="text"
                            aria-label="Unit"
                            value={item.unit ?? ''}
                            onChange={(e) =>
                              updateBloodItem(item.id, { unit: e.target.value || null })
                            }
                            placeholder="Not found"
                            className={`w-full rounded-md border px-2.5 py-1.5 text-sm font-mono ${
                              !item.unit?.trim()
                                ? 'border-amber-border bg-amber-soft text-amber placeholder:text-amber'
                                : 'border-line bg-surface text-ink'
                            }`}
                          />
                          {!item.unit?.trim() && (
                            <div className="mt-1">
                              <NotFoundWarning />
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 w-36">
                          <input
                            type="text"
                            aria-label="Reference range"
                            value={item.reference_range ?? ''}
                            onChange={(e) =>
                              updateBloodItem(item.id, {
                                reference_range: e.target.value || null,
                              })
                            }
                            placeholder="Not found"
                            className={`w-full rounded-md border px-2.5 py-1.5 text-sm font-mono tabular-nums ${
                              !item.reference_range?.trim()
                                ? 'border-amber-border bg-amber-soft text-amber placeholder:text-amber'
                                : 'border-line bg-surface text-ink'
                            }`}
                          />
                          {!item.reference_range?.trim() && (
                            <div className="mt-1">
                              <NotFoundWarning />
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 w-16 font-mono text-xs tabular-nums text-ink-secondary">
                          p. {item.page}
                        </td>
                        <td className="py-3 px-3">
                          <ConfidenceBadge level={item.confidence as ConfidenceLevel} />
                        </td>
                        <td className="py-3 px-4">
                          {needsConfirm ? (
                            <label className="inline-flex items-center gap-2 text-xs font-medium text-amber cursor-pointer whitespace-nowrap">
                              <input
                                type="checkbox"
                                checked={isConfirmed}
                                onChange={() => toggleConfirmed(item.id)}
                                className="w-4 h-4 accent-teal"
                              />
                              <span>Confirmed</span>
                            </label>
                          ) : (
                            <span className="text-xs text-ink-muted">OK</span>
                          )}
                        </td>
                        <td className="py-3 px-2">
                          <button
                            type="button"
                            onClick={() => removeBloodRow(item.id)}
                            aria-label={`Remove ${item.test_name || 'row'}`}
                            className="p-1.5 rounded-md text-ink-muted hover:text-emergency hover:bg-emergency-soft cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="md:hidden divide-y divide-line">
              {bloodData.items.map((item) => {
                const needsConfirm = bloodItemNeedsConfirmation(item);
                const isConfirmed = Boolean(confirmedIds[item.id]);
                return (
                  <div
                    key={item.id}
                    className={`p-4 space-y-3 ${
                      needsConfirm && !isConfirmed ? 'bg-amber-soft/55' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-ink-muted">
                        Page {item.page}
                      </span>
                      <div className="flex items-center gap-2">
                        <ConfidenceBadge level={item.confidence} />
                        <button
                          type="button"
                          onClick={() => removeBloodRow(item.id)}
                          aria-label={`Remove ${item.test_name || 'row'}`}
                          className="p-1 text-ink-muted hover:text-emergency"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div>
                        <label className="text-xs text-ink-muted block mb-1">
                          Test name
                        </label>
                        <input
                          type="text"
                          value={item.test_name ?? ''}
                          onChange={(e) =>
                            updateBloodItem(item.id, {
                              test_name: e.target.value || null,
                            })
                          }
                          placeholder="Not found"
                          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="text-xs text-ink-muted block mb-1">
                            Value
                          </label>
                          <input
                            type="text"
                            value={item.value ?? ''}
                            onChange={(e) =>
                              updateBloodItem(item.id, {
                                value: e.target.value || null,
                              })
                            }
                            placeholder="Not found"
                            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-mono tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-ink-muted block mb-1">
                            Unit
                          </label>
                          <input
                            type="text"
                            value={item.unit ?? ''}
                            onChange={(e) =>
                              updateBloodItem(item.id, { unit: e.target.value || null })
                            }
                            placeholder="Not found"
                            className={`w-full rounded-lg border px-3 py-2 text-sm font-mono ${
                              !item.unit?.trim()
                                ? 'border-amber-border bg-amber-soft text-amber placeholder:text-amber'
                                : 'border-line bg-surface text-ink'
                            }`}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs text-ink-muted block mb-1">
                          Reference range
                        </label>
                        <input
                          type="text"
                          value={item.reference_range ?? ''}
                          onChange={(e) =>
                            updateBloodItem(item.id, {
                              reference_range: e.target.value || null,
                            })
                          }
                          placeholder="Not found"
                          className={`w-full rounded-lg border px-3 py-2 text-sm font-mono tabular-nums ${
                            !item.reference_range?.trim()
                              ? 'border-amber-border bg-amber-soft text-amber placeholder:text-amber'
                              : 'border-line bg-surface text-ink'
                          }`}
                        />
                      </div>
                    </div>

                    {needsConfirm && (
                      <label className="flex items-center gap-2 pt-1 text-xs font-medium text-amber">
                        <input
                          type="checkbox"
                          checked={isConfirmed}
                          onChange={() => toggleConfirmed(item.id)}
                          className="w-4 h-4 accent-teal"
                        />
                        <span>I checked this value against my original report</span>
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* X-RAY / ECG PRINTED-TEXT REVIEW */}
      {draft.modality !== 'blood' && imagingData && (
        <div className="space-y-6">
          <div className="bg-surface rounded-2xl border border-line p-5 shadow-card grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Report date
              </label>
              <input
                type="text"
                value={imagingData.report_date ?? ''}
                onChange={(e) =>
                  setImagingData({ ...imagingData, report_date: e.target.value || null })
                }
                placeholder="Not found"
                className="w-full rounded-lg border border-line px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Facility
              </label>
              <input
                type="text"
                value={imagingData.facility ?? ''}
                onChange={(e) =>
                  setImagingData({ ...imagingData, facility: e.target.value || null })
                }
                placeholder="Not found"
                className="w-full rounded-lg border border-line px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Device / machine
              </label>
              <input
                type="text"
                value={imagingData.device_name ?? ''}
                onChange={(e) =>
                  setImagingData({ ...imagingData, device_name: e.target.value || null })
                }
                placeholder="Not found"
                className="w-full rounded-lg border border-line px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted mb-1">
                Patient ID (masked)
              </p>
              <p className="px-3 py-1.5 rounded-lg bg-surface-muted text-sm font-mono text-ink-secondary">
                {maskPatientIdentifier(imagingData.patient_name)}
              </p>
            </div>
          </div>

          {/* Printed measurements */}
          <div className="bg-surface rounded-2xl border border-line shadow-card overflow-hidden">
            <div className="px-5 py-4 border-b border-line flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-medium text-ink">
                  Printed measurements ({imagingData.printed_measurements.length})
                </h2>
                {unconfirmedImagingCount > 0 && (
                  <p className="text-xs text-amber font-medium mt-0.5">
                    Please confirm {unconfirmedImagingCount} flagged measurement
                    {unconfirmedImagingCount === 1 ? '' : 's'} below.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={addMeasurement}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line-strong text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add measurement</span>
              </button>
            </div>

            {imagingData.printed_measurements.length === 0 ? (
              <p className="p-5 text-sm text-ink-muted">
                No printed measurements were found on this document.
              </p>
            ) : (
              <div className="divide-y divide-line">
                {imagingData.printed_measurements.map((m) => {
                  const needsConfirm = imagingMeasurementNeedsConfirmation(m);
                  const isConfirmed = Boolean(confirmedIds[m.id]);
                  return (
                    <div
                      key={m.id}
                      className={`p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center ${
                        needsConfirm && !isConfirmed ? 'bg-amber-soft/55' : ''
                      }`}
                    >
                      <div className="md:col-span-3">
                        <label className="md:hidden text-xs text-ink-muted block mb-1">
                          Measurement
                        </label>
                        <input
                          type="text"
                          value={m.name ?? ''}
                          onChange={(e) =>
                            updateMeasurement(m.id, { name: e.target.value || null })
                          }
                          placeholder="Not found"
                          className="w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-sm"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="md:hidden text-xs text-ink-muted block mb-1">
                          Value
                        </label>
                        <input
                          type="text"
                          value={m.value ?? ''}
                          onChange={(e) =>
                            updateMeasurement(m.id, { value: e.target.value || null })
                          }
                          placeholder="Not found"
                          className="w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div className="md:col-span-1">
                        <label className="md:hidden text-xs text-ink-muted block mb-1">
                          Unit
                        </label>
                        <input
                          type="text"
                          value={m.unit ?? ''}
                          onChange={(e) =>
                            updateMeasurement(m.id, { unit: e.target.value || null })
                          }
                          placeholder="Not found"
                          className={`w-full rounded-md border px-2 py-1.5 text-sm font-mono ${
                            !m.unit?.trim()
                              ? 'border-amber-border bg-amber-soft text-amber placeholder:text-amber'
                              : 'border-line bg-surface text-ink'
                          }`}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="md:hidden text-xs text-ink-muted block mb-1">
                          Printed range
                        </label>
                        <input
                          type="text"
                          value={m.reference_range ?? ''}
                          onChange={(e) =>
                            updateMeasurement(m.id, {
                              reference_range: e.target.value || null,
                            })
                          }
                          placeholder="Not found"
                          className={`w-full rounded-md border px-2.5 py-1.5 text-sm font-mono tabular-nums ${
                            !m.reference_range?.trim()
                              ? 'border-amber-border bg-amber-soft text-amber placeholder:text-amber'
                              : 'border-line bg-surface text-ink'
                          }`}
                        />
                      </div>
                      <div className="md:col-span-2 flex items-center gap-2">
                        <ConfidenceBadge level={m.confidence} />
                      </div>
                      <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-2">
                        {needsConfirm ? (
                          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-amber cursor-pointer whitespace-nowrap">
                            <input
                              type="checkbox"
                              checked={isConfirmed}
                              onChange={() => toggleConfirmed(m.id)}
                              className="w-4 h-4 accent-teal"
                            />
                            <span>Confirmed</span>
                          </label>
                        ) : (
                          <span className="text-xs text-ink-muted">OK</span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeMeasurement(m.id)}
                          aria-label={`Remove ${m.name || 'measurement'}`}
                          className="p-1.5 rounded-md text-ink-muted hover:text-emergency cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Written Report Text Sections */}
          <div className="bg-surface rounded-2xl border border-line shadow-card overflow-hidden">
            <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-medium text-ink">
                  Written report text ({imagingData.report_text_sections.length})
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Verify exact wording from Findings, Impression, Interpretation, or
                  Sign-Off sections.
                </p>
              </div>
              <button
                type="button"
                onClick={addTextSection}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line-strong text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add section</span>
              </button>
            </div>

            {imagingData.report_text_sections.length === 0 ? (
              <div className="p-5 bg-surface-muted/40 text-sm text-ink-secondary">
                {SAFETY_COPY.imagingNoWrittenText}
              </div>
            ) : (
              <div className="divide-y divide-line">
                {imagingData.report_text_sections.map((sec) => (
                  <div key={sec.id} className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <input
                        type="text"
                        aria-label="Section heading"
                        value={sec.heading ?? ''}
                        onChange={(e) =>
                          updateTextSection(sec.id, { heading: e.target.value || null })
                        }
                        placeholder="Section heading"
                        className="rounded-md border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink w-full max-w-xs"
                      />
                      <button
                        type="button"
                        onClick={() => removeTextSection(sec.id)}
                        aria-label={`Remove ${sec.heading || 'section'}`}
                        className="p-1.5 rounded-md text-ink-muted hover:text-emergency cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      aria-label="Printed section text"
                      value={sec.text}
                      onChange={(e) =>
                        updateTextSection(sec.id, { text: e.target.value })
                      }
                      className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink leading-relaxed resize-y"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Error + Action Bar */}
      <div role="alert" aria-live="polite" className="min-h-[1.25rem] mt-5">
        {error && (
          <div className="rounded-xl border border-emergency-border bg-emergency-soft p-4 flex items-start gap-2.5 text-sm text-emergency">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p>{error}</p>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-5 border-t border-line">
        <p className="text-xs text-ink-muted max-w-md">
          Only the values you confirm above will be sent to generate the plain-language
          explanation.
        </p>
        <button
          type="button"
          disabled={!canSubmit || submitting}
          onClick={() => void handleConfirmAndExplain()}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-teal text-white text-sm font-medium hover:bg-teal-hover disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Preparing explanation...</span>
            </>
          ) : (
            <>
              <span>Confirm and explain.</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
