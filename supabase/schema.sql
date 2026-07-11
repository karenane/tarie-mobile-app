-- Tarié shared reporting schema.
-- Run this once in the Supabase SQL editor (Dashboard > SQL Editor > New query).
-- It creates the shared tables both the citizen app and the Governance
-- Intelligence Dashboard read, matching server/supabaseStore.ts.

create table if not exists public.citizens (
  id text primary key,
  name text not null,
  phone text not null default '',
  normalized_phone text unique,
  updated_at timestamptz not null default now(),
  -- Full StoredCitizen snapshot so the app round-trips profiles losslessly.
  profile jsonb not null
);

create table if not exists public.reports (
  reference_id text primary key,
  channel text not null check (channel in ('app', 'voice')),
  category text not null,
  severity text not null,
  status text not null default 'New',
  state text,
  lga text,
  ward text,
  normalized_phone text,
  created_at timestamptz not null default now(),
  -- Full CitizenReport snapshot; the columns above are the queryable subset
  -- the dashboard needs for zone aggregation.
  payload jsonb not null
);

create index if not exists reports_zone_idx on public.reports (state, lga, created_at desc);
create index if not exists reports_phone_idx on public.reports (normalized_phone);

create table if not exists public.voice_intake_events (
  id bigint generated always as identity primary key,
  reference_id text not null,
  received_at timestamptz not null default now(),
  provider_metadata jsonb
);

alter table public.citizens enable row level security;
alter table public.reports enable row level security;
alter table public.voice_intake_events enable row level security;

-- Demo-grade policies: the anon key may read and file reports, which is the
-- nature of a public intake channel. Reports and voice events are append only
-- (no update or delete for anon). Before production, move server writes to the
-- service_role key and drop the anon write policies below.

create policy "demo_anon_select_citizens" on public.citizens
  for select to anon using (true);
create policy "demo_anon_insert_citizens" on public.citizens
  for insert to anon with check (true);
create policy "demo_anon_update_citizens" on public.citizens
  for update to anon using (true) with check (true);

create policy "demo_anon_select_reports" on public.reports
  for select to anon using (true);
create policy "demo_anon_insert_reports" on public.reports
  for insert to anon with check (true);

create policy "demo_anon_select_voice_events" on public.voice_intake_events
  for select to anon using (true);
create policy "demo_anon_insert_voice_events" on public.voice_intake_events
  for insert to anon with check (true);
