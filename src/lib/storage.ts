import type { ConsentRecord, FeedbackEntry, SavedReport } from '../types/medical.ts';

function userKey(userId: string, suffix: 'reports' | 'consent' | 'feedback'): string {
  return `mra:${userId}:${suffix}`;
}

export function readConsent(userId: string): ConsentRecord | null {
  try {
    const raw = localStorage.getItem(userKey(userId, 'consent'));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConsentRecord;
    if (
      !parsed.version ||
      !parsed.acceptedAt ||
      !parsed.authorizedUpload ||
      !parsed.informationalUnderstanding
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveConsent(userId: string, record: ConsentRecord): void {
  localStorage.setItem(userKey(userId, 'consent'), JSON.stringify(record));
}

export function readReports(userId: string): SavedReport[] {
  try {
    const raw = localStorage.getItem(userKey(userId, 'reports'));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedReport[]) : [];
  } catch {
    return [];
  }
}

export function saveReport(userId: string, report: SavedReport): SavedReport[] {
  const current = readReports(userId);
  const idx = current.findIndex((r) => r.id === report.id);
  const next =
    idx >= 0
      ? current.map((r) => (r.id === report.id ? report : r))
      : [report, ...current];
  localStorage.setItem(userKey(userId, 'reports'), JSON.stringify(next));
  return next;
}

export function deleteReport(userId: string, reportId: string): SavedReport[] {
  const next = readReports(userId).filter((r) => r.id !== reportId);
  localStorage.setItem(userKey(userId, 'reports'), JSON.stringify(next));
  return next;
}

export function markReportReviewed(userId: string, reportId: string): SavedReport[] {
  const current = readReports(userId);
  const next = current.map((r) =>
    r.id === reportId
      ? {
          ...r,
          reviewedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          reviewedByNote: 'Marked reviewed in prototype clinician queue.',
        }
      : r,
  );
  localStorage.setItem(userKey(userId, 'reports'), JSON.stringify(next));
  return next;
}

export function readFeedback(userId: string): FeedbackEntry[] {
  try {
    const raw = localStorage.getItem(userKey(userId, 'feedback'));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FeedbackEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveFeedback(userId: string, entry: FeedbackEntry): FeedbackEntry[] {
  const next = [entry, ...readFeedback(userId)];
  localStorage.setItem(userKey(userId, 'feedback'), JSON.stringify(next));
  return next;
}

export function deleteAllUserScopedData(userId: string): void {
  localStorage.removeItem(userKey(userId, 'reports'));
  localStorage.removeItem(userKey(userId, 'consent'));
  localStorage.removeItem(userKey(userId, 'feedback'));
}

export function exportReportAsText(report: SavedReport): string {
  const lines: string[] = [];
  lines.push('MEDICAL REPORT ANALYZER — INFORMATIONAL SUMMARY');
  lines.push('='.repeat(54));
  lines.push(`Report type: ${report.modality.toUpperCase()}`);
  lines.push(`Created: ${new Date(report.createdAt).toLocaleString()}`);
  lines.push(`File: ${report.fileName}`);
  lines.push('');

  if (report.modality === 'blood' && report.bloodExtraction) {
    lines.push(`Document type: ${report.bloodExtraction.document_type ?? 'Not found'}`);
    lines.push(`Report date: ${report.bloodExtraction.report_date ?? 'Not found'}`);
    lines.push(`Lab name: ${report.bloodExtraction.lab_name ?? 'Not found'}`);
    lines.push('');
    lines.push('EXTRACTED RESULTS');
    lines.push('-'.repeat(54));
    for (const item of report.bloodExtraction.items) {
      lines.push(
        `- ${item.test_name ?? 'Not found'} | Value: ${item.value ?? 'Not found'} ${item.unit ?? '(Unit: Not found)'} | Range: ${item.reference_range ?? 'Not found'} | Page ${item.page} | Confidence: ${item.confidence}`,
      );
    }
    if (report.bloodExplanation) {
      lines.push('');
      lines.push('PLAIN-LANGUAGE EXPLANATIONS');
      lines.push('-'.repeat(54));
      for (const exp of report.bloodExplanation.items) {
        lines.push(`${exp.test_name}`);
        lines.push(`  Meaning: ${exp.plain_meaning}`);
        lines.push(`  Range check: ${exp.status_vs_report_range}`);
        lines.push(`  Context: ${exp.context_note}`);
      }
      lines.push('');
      lines.push('QUESTIONS TO ASK YOUR DOCTOR');
      lines.push('-'.repeat(54));
      report.bloodExplanation.questions_for_doctor.forEach((q, idx) => {
        lines.push(`${idx + 1}. ${q}`);
      });
    }
  } else if (report.imagingExtraction) {
    lines.push(`Document type: ${report.imagingExtraction.doc_type ?? 'Not found'}`);
    lines.push(`Report date: ${report.imagingExtraction.report_date ?? 'Not found'}`);
    lines.push(`Facility: ${report.imagingExtraction.facility ?? 'Not found'}`);
    lines.push('Note: AI interpretation of images: not yet enabled.');
    lines.push('');
    lines.push('PRINTED MEASUREMENTS');
    lines.push('-'.repeat(54));
    if (report.imagingExtraction.printed_measurements.length === 0) {
      lines.push('None printed.');
    } else {
      for (const m of report.imagingExtraction.printed_measurements) {
        lines.push(
          `- ${m.name ?? 'Not found'} | Value: ${m.value ?? 'Not found'} ${m.unit ?? '(Unit: Not found)'} | Range: ${m.reference_range ?? 'Not found'} | Confidence: ${m.confidence}`,
        );
      }
    }
    lines.push('');
    lines.push('WRITTEN REPORT TEXT');
    lines.push('-'.repeat(54));
    if (report.imagingExtraction.report_text_sections.length === 0) {
      lines.push(
        'This tool can read the printed labels on this image, but it cannot interpret the picture itself. Ask the doctor who issued this report to explain the findings.',
      );
    } else {
      for (const sec of report.imagingExtraction.report_text_sections) {
        lines.push(`[${sec.heading ?? 'Section'}] ${sec.text}`);
      }
    }
    if (report.imagingExplanation?.questions_for_doctor.length) {
      lines.push('');
      lines.push('QUESTIONS TO ASK YOUR DOCTOR');
      lines.push('-'.repeat(54));
      report.imagingExplanation.questions_for_doctor.forEach((q, idx) => {
        lines.push(`${idx + 1}. ${q}`);
      });
    }
  }

  lines.push('');
  lines.push('SAFETY NOTICE');
  lines.push('-'.repeat(54));
  lines.push(
    'This tool provides general information from your document. It does not diagnose conditions, recommend treatment, or replace a qualified healthcare professional. It is not an emergency service.',
  );
  lines.push(
    'If you have severe or sudden symptoms such as chest pain, difficulty breathing, fainting, or confusion, seek emergency care immediately. Do not wait for this tool.',
  );
  return lines.join('\n');
}
