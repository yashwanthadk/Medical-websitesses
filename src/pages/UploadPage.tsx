import { useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Droplets,
  FileText,
  Loader2,
  ScanLine,
  Upload,
} from 'lucide-react';
import { ProgressStepper } from '../components/ProgressStepper.tsx';
import { extractDocumentData } from '../lib/api.ts';
import {
  ALLOWED_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  SAFETY_COPY,
  formatBytes,
} from '../lib/safety.ts';
import type { ActiveUploadDraft, Modality, UploadMetadata } from '../types/medical.ts';

type UploadStatus = 'idle' | 'validating' | 'processing' | 'completed' | 'failed';

interface UploadPageProps {
  initialModality: Modality;
  mockMode: boolean;
  onExtracted: (draft: ActiveUploadDraft) => void;
}

const MODALITY_INFO: Record<
  Modality,
  { label: string; icon: typeof Droplets; subtitle: string }
> = {
  blood: {
    label: 'Blood Report',
    icon: Droplets,
    subtitle: 'Full extraction, value review, and plain-language explanation.',
  },
  xray: {
    label: 'X-ray',
    icon: ScanLine,
    subtitle: 'Reads printed report text only. Does not interpret X-ray images.',
  },
  ecg: {
    label: 'ECG',
    icon: Activity,
    subtitle: 'Reads printed measurements and text only. Does not read waveforms.',
  },
};

export function UploadPage({
  initialModality,
  mockMode,
  onExtracted,
}: UploadPageProps) {
  const [modality, setModality] = useState<Modality>(initialModality);
  const [status, setStatus] = useState<UploadStatus>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Optional metadata for X-ray / ECG
  const [reportDate, setReportDate] = useState('');
  const [facilityName, setFacilityName] = useState('');
  const [bodyPart, setBodyPart] = useState('');
  const [recordingType, setRecordingType] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const buildMetadata = (): UploadMetadata | undefined => {
    if (modality === 'blood') return undefined;
    return {
      reportDate: reportDate.trim(),
      facilityName: facilityName.trim(),
      bodyPart: modality === 'xray' ? bodyPart.trim() : undefined,
      recordingType: modality === 'ecg' ? recordingType.trim() : undefined,
    };
  };

  const validateFile = (file: File): string | null => {
    const typeOk = (ALLOWED_MIME_TYPES as readonly string[]).includes(file.type);
    const ext = file.name.toLowerCase().split('.').pop() || '';
    const extOk = ['pdf', 'jpg', 'jpeg', 'png'].includes(ext);

    if (!typeOk && !extOk) {
      return `Unsupported file type ("${file.type || ext || 'unknown'}"). Please upload a PDF, JPG, or PNG file.`;
    }
    if (file.type && !typeOk) {
      return `Unsupported file type ("${file.type}"). Please upload a PDF, JPG, or PNG file.`;
    }
    if (file.size === 0) {
      return 'This file appears to be empty. Please select another document.';
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return `This file is ${formatBytes(file.size)}, which exceeds the 10 MB limit. Please upload a smaller PDF, JPG, or PNG.`;
    }
    return null;
  };

  const processFile = async (file: File) => {
    setErrorMessage('');
    setSelectedFile(file);
    setStatus('validating');

    await new Promise((r) => setTimeout(r, 180));
    const validationErr = validateFile(file);
    if (validationErr) {
      setStatus('failed');
      setErrorMessage(validationErr);
      return;
    }

    setStatus('processing');
    try {
      const result = await extractDocumentData({ modality, file });
      setStatus('completed');
      const draft: ActiveUploadDraft = {
        modality,
        fileName: file.name,
        fileSizeBytes: file.size,
        fileMimeType: file.type || 'application/octet-stream',
        metadata: buildMetadata(),
        isMock: result.isMock,
        bloodExtraction: result.bloodExtraction,
        imagingExtraction: result.imagingExtraction,
      };
      setTimeout(() => onExtracted(draft), 250);
    } catch (err) {
      setStatus('failed');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'We could not read this document. Please check the file and try again.',
      );
    }
  };

  const runSampleDemo = async (
    variant: 'standard' | 'no_written_text' = 'standard',
  ) => {
    setErrorMessage('');
    setSelectedFile(null);
    setStatus('processing');
    try {
      const result = await extractDocumentData({
        modality,
        mockSampleVariant: variant,
        forceMock: true,
      });
      setStatus('completed');
      const sampleName =
        modality === 'blood'
          ? 'sample_blood_panel.pdf'
          : modality === 'xray'
            ? variant === 'no_written_text'
              ? 'sample_xray_labels_only.png'
              : 'sample_chest_xray_report.pdf'
            : variant === 'no_written_text'
              ? 'sample_ecg_no_text.png'
              : 'sample_12lead_ecg_printout.pdf';
      const draft: ActiveUploadDraft = {
        modality,
        fileName: sampleName,
        fileSizeBytes: 248_320,
        fileMimeType: sampleName.endsWith('.pdf') ? 'application/pdf' : 'image/png',
        metadata: buildMetadata(),
        isMock: true,
        bloodExtraction: result.bloodExtraction,
        imagingExtraction: result.imagingExtraction,
      };
      setTimeout(() => onExtracted(draft), 250);
    } catch (err) {
      setStatus('failed');
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load sample document.',
      );
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (status === 'processing' || status === 'validating') return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      void processFile(file);
    }
  };

  const handleModalitySwitch = (next: Modality) => {
    setModality(next);
    setStatus('idle');
    setErrorMessage('');
    setSelectedFile(null);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 animate-panel">
      <ProgressStepper current="upload" />

      <div className="mb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink mb-2">
          Upload a medical report
        </h1>
        <p className="text-sm sm:text-base text-ink-secondary">
          {SAFETY_COPY.uploadNotice}
        </p>
      </div>

      {/* Modality Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Report type"
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-xl bg-surface-muted border border-line mb-6"
      >
        {(['blood', 'xray', 'ecg'] as Modality[]).map((m) => {
          const Icon = MODALITY_INFO[m].icon;
          const active = modality === m;
          return (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleModalitySwitch(m)}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-surface text-teal shadow-sm border border-line/60'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{MODALITY_INFO[m].label}</span>
            </button>
          );
        })}
      </div>

      {/* X-ray / ECG printed-text badge + metadata notice */}
      {modality !== 'blood' && (
        <div className="mb-6 rounded-2xl border border-amber-border bg-amber-soft p-5 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-surface text-amber border border-amber-border">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{SAFETY_COPY.imagingBadge}</span>
            </span>
          </div>
          <p className="text-sm text-ink leading-relaxed">
            {SAFETY_COPY.imagingBanner}
          </p>
        </div>
      )}

      {/* Optional metadata form for X-ray / ECG */}
      {modality !== 'blood' && (
        <div className="bg-surface rounded-2xl border border-line p-5 sm:p-6 shadow-card mb-6">
          <h2 className="font-display text-lg font-medium text-ink mb-1">
            Document details (optional)
          </h2>
          <p className="text-xs text-ink-muted mb-4">
            Add context to organize this printed report in your local history.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="meta-date"
                className="block text-xs font-medium text-ink mb-1"
              >
                Report date
              </label>
              <input
                id="meta-date"
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label
                htmlFor="meta-facility"
                className="block text-xs font-medium text-ink mb-1"
              >
                Facility name (optional)
              </label>
              <input
                id="meta-facility"
                type="text"
                value={facilityName}
                onChange={(e) => setFacilityName(e.target.value)}
                placeholder="e.g., Bayfront Imaging"
                className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
              />
            </div>
            {modality === 'xray' ? (
              <div>
                <label
                  htmlFor="meta-bodypart"
                  className="block text-xs font-medium text-ink mb-1"
                >
                  Body part
                </label>
                <input
                  id="meta-bodypart"
                  type="text"
                  value={bodyPart}
                  onChange={(e) => setBodyPart(e.target.value)}
                  placeholder="e.g., Chest, Left knee"
                  className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
                />
              </div>
            ) : (
              <div>
                <label
                  htmlFor="meta-recording"
                  className="block text-xs font-medium text-ink mb-1"
                >
                  Recording type
                </label>
                <input
                  id="meta-recording"
                  type="text"
                  value={recordingType}
                  onChange={(e) => setRecordingType(e.target.value)}
                  placeholder="e.g., 12-lead resting ECG"
                  className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upload Dropzone */}
      <div className="bg-surface rounded-2xl border border-line shadow-card p-6 sm:p-8">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          aria-label={`Upload ${MODALITY_INFO[modality].label} file`}
          className={`rounded-xl border-2 border-dashed p-8 sm:p-10 text-center transition-colors ${
            isDragging
              ? 'border-teal bg-teal-soft'
              : status === 'failed'
                ? 'border-emergency-border bg-emergency-soft/40'
                : 'border-line-strong bg-canvas/70 hover:border-teal/50'
          }`}
        >
          <input
            ref={fileInputRef}
            id="report-file-input"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={handleInputChange}
            className="sr-only"
          />

          <div className="w-12 h-12 rounded-2xl bg-surface border border-line mx-auto mb-4 flex items-center justify-center text-teal">
            {status === 'validating' || status === 'processing' ? (
              <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
            ) : status === 'completed' ? (
              <CheckCircle2 className="w-6 h-6 text-sage" aria-hidden="true" />
            ) : status === 'failed' ? (
              <AlertTriangle className="w-6 h-6 text-emergency" aria-hidden="true" />
            ) : (
              <Upload className="w-6 h-6" aria-hidden="true" />
            )}
          </div>

          <h2 className="font-display text-xl font-medium text-ink mb-1">
            {status === 'idle' && `Drop your ${MODALITY_INFO[modality].label.toLowerCase()} here`}
            {status === 'validating' && 'Validating file...'}
            {status === 'processing' &&
              (modality === 'blood'
                ? 'Reading printed lab values...'
                : 'Reading printed report text only...')}
            {status === 'completed' && 'Extraction complete'}
            {status === 'failed' && 'Upload could not be completed'}
          </h2>

          <p className="text-sm text-ink-secondary mb-5 max-w-md mx-auto">
            {status === 'idle' &&
              'Accepts PDF, JPG, or PNG files up to 10 MB.'}
            {status === 'validating' &&
              (selectedFile ? `Checking ${selectedFile.name}` : 'Checking format and size')}
            {status === 'processing' &&
              'We extract only what is visibly printed. Next you will review and confirm every line.'}
            {status === 'completed' && 'Opening the verification table...'}
            {status === 'failed' && 'Please choose another file and try again.'}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              disabled={status === 'validating' || status === 'processing'}
              onClick={() => fileInputRef.current?.click()}
              className="px-5 py-2.5 rounded-xl bg-teal text-white text-sm font-medium hover:bg-teal-hover disabled:opacity-50 transition-colors cursor-pointer"
            >
              Choose a file
            </button>
            <button
              type="button"
              disabled={status === 'validating' || status === 'processing'}
              onClick={() => void runSampleDemo('standard')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-line-strong bg-surface text-ink text-sm font-medium hover:bg-surface-muted disabled:opacity-50 transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4 text-teal" aria-hidden="true" />
              <span>
                {modality === 'blood'
                  ? 'Try sample blood report'
                  : modality === 'xray'
                    ? 'Try sample X-ray text'
                    : 'Try sample ECG printout'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {modality !== 'blood' && (
            <div className="mt-3">
              <button
                type="button"
                disabled={status === 'validating' || status === 'processing'}
                onClick={() => void runSampleDemo('no_written_text')}
                className="text-xs font-medium text-teal underline underline-offset-4 hover:text-teal-hover disabled:opacity-50 cursor-pointer"
              >
                Demo: sample with printed labels only (no written report text)
              </button>
            </div>
          )}

          {/* Upload state text */}
          <p className="text-xs text-ink-muted mt-5 font-mono tabular-nums" aria-live="polite">
            Status: {status}
            {selectedFile ? ` · ${selectedFile.name} (${formatBytes(selectedFile.size)})` : ''}
            {mockMode ? ' · Mock mode active' : ''}
          </p>
        </div>

        {/* Inline Error Message */}
        <div role="alert" aria-live="polite" className="min-h-[1.25rem] mt-4">
          {status === 'failed' && errorMessage && (
            <div className="rounded-xl border border-emergency-border bg-emergency-soft p-4 flex items-start gap-2.5 text-sm text-emergency">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>{errorMessage}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
