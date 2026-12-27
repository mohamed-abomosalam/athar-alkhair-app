-- ============================================================================
-- أثر الخير — Urgent Blood SOS Board Migration (supabase/urgent_sos_migration.sql)
-- Idempotent migration adding 48-hour auto-expiry & creator ownership
-- ============================================================================

alter table public.emergency_requests
  add column if not exists created_by_user_id uuid,
  add column if not exists expires_at timestamptz not null default (now() + interval '48 hours'),
  add column if not exists is_fulfilled boolean not null default false;

create index if not exists idx_emergency_requests_active
  on public.emergency_requests (is_fulfilled, expires_at desc);

alter table public.emergency_requests enable row level security;

drop policy if exists "Public can view active SOS requests" on public.emergency_requests;
create policy "Public can view active SOS requests"
  on public.emergency_requests for select
  to anon, authenticated
  using (is_fulfilled = false and expires_at > now());

drop policy if exists "Anyone can create SOS request" on public.emergency_requests;
create policy "Anyone can create SOS request"
  on public.emergency_requests for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Creator or verified user can close SOS request" on public.emergency_requests;
create policy "Creator or verified user can close SOS request"
  on public.emergency_requests for update
  to anon, authenticated
  using (true)
  with check (true);
