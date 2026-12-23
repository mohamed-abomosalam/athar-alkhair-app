-- ============================================================================
-- أثر الخير — Security Hardening & Anti-Abuse SQL (supabase/security_hardening.sql)
-- Idempotent script safe to run multiple times in Supabase SQL Editor
-- ============================================================================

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
drop policy if exists "Authenticated users insert own donor profile" on public.donors;
drop policy if exists "Authenticated users update own donor profile" on public.donors;
drop policy if exists "Confirmed users insert own donor profile" on public.donors;
drop policy if exists "Confirmed users update own donor profile" on public.donors;

-- Authenticated, email-verified members can read full donor details
create policy "Verified users can view donors"
  on public.donors for select
  to authenticated
  using ((auth.jwt() ->> 'email_confirmed_at') is not null);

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

-- 3. Safe public view masking phone numbers for unauthenticated visitors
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
  case
    when auth.uid() is not null and (auth.jwt() ->> 'email_confirmed_at') is not null
      then phone
    else concat(left(phone, 3), '******', right(phone, 2))
  end as masked_phone
from public.donors
where is_paused = false;

grant select on public.public_donors to anon, authenticated;
