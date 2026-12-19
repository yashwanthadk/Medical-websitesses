import type {
  ConsentRecord,
  FeedbackEntry,
  SavedReport,
  UserSession,
} from '../types/medical.ts';
import {
  deleteAllUserScopedData,
  deleteReport as deleteLocalReport,
  markReportReviewed as markLocalReportReviewed,
  readConsent as readLocalConsent,
  readFeedback as readLocalFeedback,
  readReports as readLocalReports,
  saveConsent as saveLocalConsent,
  saveFeedback as saveLocalFeedback,
  saveReport as saveLocalReport,
} from './storage.ts';
import { getSupabaseClient } from './supabase.ts';

const DEMO_USER_ID = 'demo_local_user';

export function shouldUseRemoteSupabase(session: UserSession | null): boolean {
  if (!session || session.isGuest || session.userId === DEMO_USER_ID) {
    return false;
  }
  return getSupabaseClient() !== null;
}

function mapReportRowToSavedReport(row: Record<string, unknown>): SavedReport {
  return {
    id: String(row.id),
    ownerId: String(row.user_id),
    modality: row.modality as SavedReport['modality'],
    fileName: String(row.file_name),
    fileSizeBytes: Number(row.file_size_bytes ?? 0),
    fileMimeType: String(row.file_mime_type ?? 'application/octet-stream'),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at ?? row.created_at),
    status: (row.status as SavedReport['status']) ?? 'completed',
    isMock: Boolean(row.is_mock),
    metadata: (row.metadata as SavedReport['metadata']) ?? undefined,
    bloodExtraction: (row.blood_extraction as SavedReport['bloodExtraction']) ?? undefined,
    bloodExplanation: (row.blood_explanation as SavedReport['bloodExplanation']) ?? undefined,
    imagingExtraction:
      (row.imaging_extraction as SavedReport['imagingExtraction']) ?? undefined,
    imagingExplanation:
      (row.imaging_explanation as SavedReport['imagingExplanation']) ?? undefined,
    flaggedForReview: Boolean(row.flagged_for_review),
    flagReasons: Array.isArray(row.flag_reasons) ? (row.flag_reasons as string[]) : [],
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : undefined,
    reviewedByNote: row.reviewed_by_note ? String(row.reviewed_by_note) : undefined,
  };
}

function mapSavedReportToRow(report: SavedReport, userId: string) {
  return {
    id: report.id,
    user_id: userId,
    modality: report.modality,
    file_name: report.fileName,
    file_size_bytes: report.fileSizeBytes,
    file_mime_type: report.fileMimeType,
    status: report.status,
    is_mock: report.isMock,
    metadata: report.metadata ?? null,
    blood_extraction: report.bloodExtraction ?? null,
    blood_explanation: report.bloodExplanation ?? null,
    imaging_extraction: report.imagingExtraction ?? null,
    imaging_explanation: report.imagingExplanation ?? null,
    flagged_for_review: report.flaggedForReview,
    flag_reasons: report.flagReasons,
    reviewed_at: report.reviewedAt ?? null,
    reviewed_by_note: report.reviewedByNote ?? null,
    created_at: report.createdAt,
    updated_at: report.updatedAt,
  };
}

function formatSupabaseError(error: { message?: string; code?: string }): string {
  if (error.code === '42P01' || error.message?.includes('Could not find the table')) {
    return 'Supabase table not found yet. Run supabase/schema.sql in your Supabase SQL Editor, then try again.';
  }
  return error.message || 'Could not sync with Supabase.';
}

export async function fetchUserConsent(
  session: UserSession,
): Promise<{ data: ConsentRecord | null; error: string | null }> {
  if (!shouldUseRemoteSupabase(session)) {
    return { data: readLocalConsent(session.userId), error: null };
  }
  const supabase = getSupabaseClient()!;
  const { data, error } = await supabase
    .from('consent_records')
    .select('version, accepted_at, authorized_upload, informational_understanding')
    .eq('user_id', session.userId)
    .order('accepted_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return {
      data: readLocalConsent(session.userId),
      error: formatSupabaseError(error),
    };
  }
  if (!data) {
    return { data: null, error: null };
  }
  const record: ConsentRecord = {
    version: data.version,
    acceptedAt: data.accepted_at,
    authorizedUpload: Boolean(data.authorized_upload),
    informationalUnderstanding: Boolean(data.informational_understanding),
  };
  saveLocalConsent(session.userId, record);
  return { data: record, error: null };
}

export async function persistUserConsent(
  session: UserSession,
  record: ConsentRecord,
): Promise<{ ok: boolean; error: string | null }> {
  saveLocalConsent(session.userId, record);
  if (!shouldUseRemoteSupabase(session)) {
    return { ok: true, error: null };
  }
  const supabase = getSupabaseClient()!;
  const { error } = await supabase.from('consent_records').upsert(
    {
      user_id: session.userId,
      version: record.version,
      authorized_upload: record.authorizedUpload,
      informational_understanding: record.informationalUnderstanding,
      accepted_at: record.acceptedAt,
    },
    { onConflict: 'user_id,version' },
  );
  if (error) {
    return { ok: false, error: formatSupabaseError(error) };
  }
  return { ok: true, error: null };
}

export async function fetchUserReports(
  session: UserSession,
): Promise<{ data: SavedReport[]; error: string | null }> {
  if (!shouldUseRemoteSupabase(session)) {
    return { data: readLocalReports(session.userId), error: null };
  }
  const supabase = getSupabaseClient()!;
  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .eq('user_id', session.userId)
    .order('created_at', { ascending: false });

  if (error) {
    return {
      data: readLocalReports(session.userId),
      error: formatSupabaseError(error),
    };
  }
  const mapped = (data ?? []).map((row) =>
    mapReportRowToSavedReport(row as Record<string, unknown>),
  );
  return { data: mapped, error: null };
}

export async function persistUserReport(
  session: UserSession,
  report: SavedReport,
): Promise<{ reports: SavedReport[]; error: string | null }> {
  const localNext = saveLocalReport(session.userId, report);
  if (!shouldUseRemoteSupabase(session)) {
    return { reports: localNext, error: null };
  }
  const supabase = getSupabaseClient()!;
  const { error } = await supabase
    .from('reports')
    .upsert(mapSavedReportToRow(report, session.userId), { onConflict: 'id' });
  if (error) {
    return { reports: localNext, error: formatSupabaseError(error) };
  }
  return { reports: localNext, error: null };
}

export async function removeUserReport(
  session: UserSession,
  reportId: string,
): Promise<{ reports: SavedReport[]; error: string | null }> {
  const localNext = deleteLocalReport(session.userId, reportId);
  if (!shouldUseRemoteSupabase(session)) {
    return { reports: localNext, error: null };
  }
  const supabase = getSupabaseClient()!;
  const { error } = await supabase
    .from('reports')
    .delete()
    .eq('id', reportId)
    .eq('user_id', session.userId);
  if (error) {
    return { reports: localNext, error: formatSupabaseError(error) };
  }
  return { reports: localNext, error: null };
}

export async function markUserReportReviewed(
  session: UserSession,
  reportId: string,
): Promise<{ reports: SavedReport[]; error: string | null }> {
  const localNext = markLocalReportReviewed(session.userId, reportId);
  if (!shouldUseRemoteSupabase(session)) {
    return { reports: localNext, error: null };
  }
  const target = localNext.find((r) => r.id === reportId);
  const supabase = getSupabaseClient()!;
  const { error } = await supabase
    .from('reports')
    .update({
      reviewed_at: target?.reviewedAt ?? new Date().toISOString(),
      updated_at: target?.updatedAt ?? new Date().toISOString(),
      reviewed_by_note:
        target?.reviewedByNote ?? 'Marked reviewed in prototype clinician queue.',
    })
    .eq('id', reportId)
    .eq('user_id', session.userId);
  if (error) {
    return { reports: localNext, error: formatSupabaseError(error) };
  }
  return { reports: localNext, error: null };
}

export async function fetchUserFeedback(
  session: UserSession,
): Promise<{ data: FeedbackEntry[]; error: string | null }> {
  if (!shouldUseRemoteSupabase(session)) {
    return { data: readLocalFeedback(session.userId), error: null };
  }
  const supabase = getSupabaseClient()!;
  const { data, error } = await supabase
    .from('feedback_entries')
    .select('id, report_id, category, message, created_at')
    .eq('user_id', session.userId)
    .order('created_at', { ascending: false });

  if (error) {
    return {
      data: readLocalFeedback(session.userId),
      error: formatSupabaseError(error),
    };
  }
  const mapped: FeedbackEntry[] = (data ?? []).map((row) => ({
    id: String(row.id),
    reportId: row.report_id ? String(row.report_id) : null,
    category: row.category as FeedbackEntry['category'],
    message: String(row.message),
    createdAt: String(row.created_at),
  }));
  return { data: mapped, error: null };
}

export async function persistUserFeedback(
  session: UserSession,
  entry: FeedbackEntry,
): Promise<{ entries: FeedbackEntry[]; error: string | null }> {
  const localNext = saveLocalFeedback(session.userId, entry);
  if (!shouldUseRemoteSupabase(session)) {
    return { entries: localNext, error: null };
  }
  const supabase = getSupabaseClient()!;
  const { error } = await supabase.from('feedback_entries').insert({
    id: entry.id,
    user_id: session.userId,
    report_id: entry.reportId,
    category: entry.category,
    message: entry.message,
    created_at: entry.createdAt,
  });
  if (error) {
    return { entries: localNext, error: formatSupabaseError(error) };
  }
  return { entries: localNext, error: null };
}

export async function deleteAllUserData(
  session: UserSession,
): Promise<{ error: string | null }> {
  deleteAllUserScopedData(session.userId);
  if (!shouldUseRemoteSupabase(session)) {
    return { error: null };
  }
  const supabase = getSupabaseClient()!;
  const [fbRes, rptRes, conRes] = await Promise.all([
    supabase.from('feedback_entries').delete().eq('user_id', session.userId),
    supabase.from('reports').delete().eq('user_id', session.userId),
    supabase.from('consent_records').delete().eq('user_id', session.userId),
  ]);
  const firstErr = fbRes.error || rptRes.error || conRes.error;
  if (firstErr) {
    return { error: formatSupabaseError(firstErr) };
  }
  return { error: null };
}
