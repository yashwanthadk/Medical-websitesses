-- Medical Report Analyzer — Supabase Schema & Row Level Security
-- Run this SQL once in your Supabase Dashboard -> SQL Editor.

-- 1. Consent records (versioned per user)
create table if not exists public.consent_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  version text not null,
  authorized_upload boolean not null check (authorized_upload = true),
  informational_understanding boolean not null check (informational_understanding = true),
  accepted_at timestamptz not null default now(),
  unique (user_id, version)
);

-- 2. Saved medical reports (isolated per authenticated user)
create table if not exists public.reports (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  modality text not null check (modality in ('blood', 'xray', 'ecg')),
  file_name text not null,
  file_size_bytes integer not null check (file_size_bytes >= 0),
  file_mime_type text not null,
  status text not null check (status in ('draft_review', 'completed')),
  is_mock boolean not null default false,
  metadata jsonb,
  blood_extraction jsonb,
  blood_explanation jsonb,
  imaging_extraction jsonb,
  imaging_explanation jsonb,
  flagged_for_review boolean not null default false,
  flag_reasons jsonb not null default '[]'::jsonb,
  reviewed_at timestamptz,
  reviewed_by_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reports_user_created
  on public.reports (user_id, created_at desc);

-- 3. User feedback entries
create table if not exists public.feedback_entries (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  report_id text references public.reports (id) on delete set null,
  category text not null check (
    category in ('Extraction error', 'Unclear explanation', 'Safety concern', 'Other')
  ),
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_feedback_user_created
  on public.feedback_entries (user_id, created_at desc);

-- Enable Row Level Security (RLS) on every table
alter table public.consent_records enable row level security;
alter table public.reports enable row level security;
alter table public.feedback_entries enable row level security;

-- Consent policies
drop policy if exists "consent_select_own" on public.consent_records;
create policy "consent_select_own" on public.consent_records
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "consent_insert_own" on public.consent_records;
create policy "consent_insert_own" on public.consent_records
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "consent_update_own" on public.consent_records;
create policy "consent_update_own" on public.consent_records
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "consent_delete_own" on public.consent_records;
create policy "consent_delete_own" on public.consent_records
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Reports policies
drop policy if exists "reports_select_own" on public.reports;
create policy "reports_select_own" on public.reports
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own" on public.reports
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "reports_update_own" on public.reports;
create policy "reports_update_own" on public.reports
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "reports_delete_own" on public.reports;
create policy "reports_delete_own" on public.reports
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Feedback policies
drop policy if exists "feedback_select_own" on public.feedback_entries;
create policy "feedback_select_own" on public.feedback_entries
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "feedback_insert_own" on public.feedback_entries;
create policy "feedback_insert_own" on public.feedback_entries
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "feedback_delete_own" on public.feedback_entries;
create policy "feedback_delete_own" on public.feedback_entries
  for delete to authenticated
  using ((select auth.uid()) = user_id);
