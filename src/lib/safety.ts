import type {
  BloodExtractedItem,
  BloodExtractionResult,
  ImagingDocExtractionResult,
  PrintedMeasurement,
  RangeStatus,
} from '../types/medical.ts';

export const CONSENT_VERSION = '1.0.0';

// Fixed safety copy used verbatim across required screens
export const SAFETY_COPY = {
  landingAndFooter:
    'This tool provides general information from your document. It does not diagnose conditions, recommend treatment, or replace a qualified healthcare professional. It is not an emergency service.',
  uploadNotice:
    'Please upload only documents you are authorized to share. Do not upload documents that include information you do not want processed.',
  resultsReminder:
    'Please review every value against your original report. If anything looks different, ask your clinician.',
  emergencyWarning:
    'If you have severe or sudden symptoms such as chest pain, difficulty breathing, fainting, or confusion, seek emergency care immediately. Do not wait for this tool.',
  imagingBanner:
    'This explains the written text on your document. It does not read the X-ray or ECG image for findings.',
  imagingSafety:
    'This tool explains the written text on your document. It does not diagnose conditions, recommend treatment, or replace a qualified healthcare professional. It is not an emergency service.',
  imagingBadge: 'AI interpretation of images: not yet enabled.',
  imagingNoWrittenText:
    'This tool can read the printed labels on this image, but it cannot interpret the picture itself. Ask the doctor who issued this report to explain the findings.',
  cannotDetermineText: 'Cannot determine from this report.',
  forgotPassword: 'Password reset will be available in the production version.',
  loginGenericError: 'Email or password is incorrect.',
  mockAuthLabel: 'Demo sign-in. No real account is created.',
  guestBanner:
    'Guest reports are stored on this device only and may be lost if you clear your browser data.',
  guestSoftPrompt: 'Create an account to keep your reports',
  inactivityWarning: 'You will be signed out soon. Continue?',
} as const;

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const;

export function maskPatientIdentifier(value: string | null | undefined): string {
  if (!value || !value.trim()) {
    return 'Not found';
  }
  const tokens = value.trim().split(/\s+/);
  return tokens
    .map((token) => {
      if (token.length <= 1) return '*';
      return `${token[0]}${'*'.repeat(Math.min(3, Math.max(2, token.length - 1)))}`;
    })
    .join(' ');
}

function parseLeadingNumber(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/,/g, '');
  const match = cleaned.match(/^-?\d+(\.\d+)?$/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : null;
}

/**
 * Evaluates a numeric value strictly against the reference range PRINTED on the report.
 * Never uses external or universal reference ranges.
 */
export function evaluateAgainstPrintedRange(
  valueStr: string | null | undefined,
  rangeStr: string | null | undefined,
): RangeStatus {
  const value = parseLeadingNumber(valueStr);
  if (value === null || !rangeStr || !rangeStr.trim()) {
    return 'cannot_determine';
  }

  const normalized = rangeStr
    .trim()
    .replace(/,/g, '')
    .replace(/[–—−]/g, '-')
    .replace(/\s+to\s+/i, '-');

  // Pattern: min - max (e.g., "12.0 - 15.5", "70-99")
  const betweenMatch = normalized.match(/^(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)$/);
  if (betweenMatch) {
    const low = Number(betweenMatch[1]);
    const high = Number(betweenMatch[2]);
    if (Number.isFinite(low) && Number.isFinite(high) && low <= high) {
      return value >= low && value <= high ? 'within' : 'outside';
    }
  }

  // Pattern: < X or <= X or "up to X"
  const upperMatch = normalized.match(/^(<=|<|up to)\s*(-?\d+(?:\.\d+)?)$/i);
  if (upperMatch) {
    const op = upperMatch[1].toLowerCase();
    const limit = Number(upperMatch[2]);
    if (Number.isFinite(limit)) {
      if (op === '<') return value < limit ? 'within' : 'outside';
      return value <= limit ? 'within' : 'outside';
    }
  }

  // Pattern: > X or >= X
  const lowerMatch = normalized.match(/^(>=|>)\s*(-?\d+(?:\.\d+)?)$/);
  if (lowerMatch) {
    const op = lowerMatch[1];
    const limit = Number(lowerMatch[2]);
    if (Number.isFinite(limit)) {
      if (op === '>') return value > limit ? 'within' : 'outside';
      return value >= limit ? 'within' : 'outside';
    }
  }

  return 'cannot_determine';
}

export function bloodItemNeedsConfirmation(item: BloodExtractedItem): boolean {
  return (
    item.confidence === 'low' ||
    !item.test_name?.trim() ||
    !item.value?.trim() ||
    !item.unit?.trim() ||
    !item.reference_range?.trim()
  );
}

export function imagingMeasurementNeedsConfirmation(item: PrintedMeasurement): boolean {
  return (
    item.confidence === 'low' ||
    !item.name?.trim() ||
    !item.value?.trim() ||
    !item.unit?.trim() ||
    !item.reference_range?.trim()
  );
}

export function computeBloodFlagReasons(extraction: BloodExtractionResult): string[] {
  const reasons: string[] = [];
  if (extraction.unreadable_sections.length > 0) {
    reasons.push('Unclear scan or unreadable section noted');
  }
  const hasMissingUnit = extraction.items.some((i) => !i.unit?.trim());
  if (hasMissingUnit) {
    reasons.push('One or more tests are missing units');
  }
  const hasMissingRange = extraction.items.some((i) => !i.reference_range?.trim());
  if (hasMissingRange) {
    reasons.push('One or more tests are missing a printed reference range');
  }
  const hasLowConf = extraction.items.some((i) => i.confidence === 'low');
  if (hasLowConf) {
    reasons.push('One or more values had low OCR confidence');
  }
  const seenNames = new Map<string, string>();
  let hasConflict = false;
  for (const item of extraction.items) {
    const key = (item.test_name ?? '').trim().toLowerCase();
    if (!key) continue;
    const prev = seenNames.get(key);
    if (prev !== undefined && prev !== (item.value ?? '').trim()) {
      hasConflict = true;
      break;
    }
    seenNames.set(key, (item.value ?? '').trim());
  }
  if (hasConflict) {
    reasons.push('Duplicate test names show conflicting values');
  }
  return reasons;
}

export function computeImagingFlagReasons(extraction: ImagingDocExtractionResult): string[] {
  const reasons: string[] = [];
  if (extraction.unreadable_sections.length > 0) {
    reasons.push('Unclear printed area noted on the document');
  }
  if (extraction.printed_measurements.some((m) => !m.unit?.trim())) {
    reasons.push('One or more printed measurements are missing units');
  }
  if (extraction.printed_measurements.some((m) => !m.reference_range?.trim())) {
    reasons.push('One or more printed measurements lack a printed reference range');
  }
  if (extraction.printed_measurements.some((m) => m.confidence === 'low')) {
    reasons.push('One or more printed measurements had low confidence');
  }
  if (extraction.report_text_sections.length === 0) {
    reasons.push('No written report text was found on this document');
  }
  return reasons;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateReadable(isoOrText: string | null | undefined): string {
  if (!isoOrText || !isoOrText.trim()) return 'Not found';
  const parsed = new Date(isoOrText);
  if (Number.isNaN(parsed.getTime())) return isoOrText;
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
