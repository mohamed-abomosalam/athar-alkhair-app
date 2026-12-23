-- ============================================================================
-- أثر الخير — Security Hardening & Anti-Abuse SQL (supabase/security_hardening.sql)
-- Idempotent script safe to run multiple times in Supabase SQL Editor
-- ============================================================================

alter table public.donors add column if not exists last_donation_date date;
alter table public.donors add column if not exists is_available boolean not null default true;

-- 1. Ensure unique constraint on user_id and case-insensitive unique email on donors
create unique index if not exists idx_donors_user_id_unique
  on public.donors (user_id)
  where user_id is not null;

create unique index if not exists idx_donors_email_unique
  on public.donors (lower(email))
  where email is not null and trim(email) <> '';

-- 2. Enforce strict Row-Level Security on donors
alter table public.donors enable row level security;

drop policy if exists "Public can view donors" on public.donors;
drop policy if exists "Verified users can view donors" on public.donors;
drop policy if exists "Anyone can view active donors" on public.donors;
drop policy if exists "Authenticated users insert own donor profile" on public.donors;
drop policy if exists "Authenticated users update own donor profile" on public.donors;
drop policy if exists "Confirmed users insert own donor profile" on public.donors;
drop policy if exists "Confirmed users update own donor profile" on public.donors;

-- Emergency search tab can load active donors cleanly without login
create policy "Anyone can view active donors"
  on public.donors for select
  to anon, authenticated
  using (true);

-- Only email-verified users can insert their own donor row
create policy "Confirmed users insert own donor profile"
  on public.donors for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and (auth.jwt() ->> 'email_confirmed_at') is not null
  );

-- Only email-verified users can update their own donor row
create policy "Confirmed users update own donor profile"
  on public.donors for update
  to authenticated
  using (
    auth.uid() = user_id
    and (auth.jwt() ->> 'email_confirmed_at') is not null
  )
  with check (
    auth.uid() = user_id
    and (auth.jwt() ->> 'email_confirmed_at') is not null
  );

-- 3. Safe public view masking phone numbers for bulk scraping protection
create or replace view public.public_donors as
select
  id,
  full_name,
  blood_type,
  governorate,
  city_village,
  is_paused,
  is_available,
  last_donation_date,
  total_donations,
  concat(left(phone, 3), '******', right(phone, 2)) as masked_phone
from public.donors
where is_paused = false;

grant select on public.public_donors to anon, authenticated;
