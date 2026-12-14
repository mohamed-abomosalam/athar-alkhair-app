-- ============================================================================
-- أثر الخير (Athar Al-Khair) — Supabase PostgreSQL Schema & RLS Policies
-- Dedicated exclusively to Egypt (27 Governorates)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Blood Donors Table
create table if not exists public.donors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  username text,
  email text,
  full_name text not null,
  birth_date date,
  phone text not null,
  governorate text not null default '',
  city_village text not null default '',
  blood_type text not null check (blood_type in ('O+','O-','A+','A-','B+','B-','AB+','AB-')),
  last_donation_date date,
  is_paused boolean not null default false,
  is_available boolean not null default true,
  total_donations integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id)
);

create unique index if not exists idx_donors_username_lower
  on public.donors (lower(username))
  where username is not null;

create index if not exists idx_donors_gov_blood on public.donors (governorate, blood_type);
create index if not exists idx_donors_paused on public.donors (is_paused);

-- RPC: Check if a username is available (case-insensitive)
create or replace function public.check_username_available(p_username text)
returns boolean
language sql
security definer
as $$
  select not exists (
    select 1 from public.donors
    where lower(username) = lower(trim(p_username))
  );
$$;

-- RPC: Resolve email by username for login
create or replace function public.get_email_by_username(p_username text)
returns text
language sql
security definer
as $$
  select email from public.donors
  where lower(username) = lower(trim(p_username))
  limit 1;
$$;

-- 2. Emergency SOS Blood Requests Table
create table if not exists public.emergency_requests (
  id uuid primary key default gen_random_uuid(),
  blood_type text not null check (blood_type in ('O+','O-','A+','A-','B+','B-','AB+','AB-')),
  governorate text not null,
  hospital text not null,
  city_village text default '',
  contact_phone text not null,
  units_needed integer not null default 1,
  notes text default '',
  is_fulfilled boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_emergency_active on public.emergency_requests (is_fulfilled, created_at desc);

-- 3. Community Khatmah (الختمة الجماعية - 30 Juz)
create table if not exists public.khatmah_parts (
  id uuid primary key default gen_random_uuid(),
  khatmah_number integer not null default 1,
  juz_number integer not null check (juz_number between 1 and 30),
  reserved_by text default '',
  status text not null default 'available' check (status in ('available','reserved','completed')),
  updated_at timestamptz not null default now(),
  unique(khatmah_number, juz_number)
);

-- Seed Khatmah #1 (30 Juz)
insert into public.khatmah_parts (khatmah_number, juz_number, status)
select 1, g, 'available'
from generate_series(1, 30) as g
on conflict (khatmah_number, juz_number) do nothing;

-- 4. Self-Improving AI Assistant Logs
create table if not exists public.assistant_logs (
  id uuid primary key default gen_random_uuid(),
  user_message text not null,
  assistant_reply text not null,
  model_used text default 'gemini-2.5-flash',
  key_used text default 'primary',
  helpful_rating smallint check (helpful_rating in (-1, 1)),
  created_at timestamptz not null default now()
);

-- 5. Self-Improving AI Assistant Knowledge Base (Approved Community FAQs)
create table if not exists public.assistant_knowledge (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  question_pattern text not null,
  answer_text text not null,
  is_active boolean not null default true,
  priority integer not null default 10,
  created_at timestamptz not null default now()
);

insert into public.assistant_knowledge (topic, question_pattern, answer_text, is_active, priority)
values
  ('donation_eligibility', 'شروط التبرع بالدم في مصر', 'يشترط للتبرع بالدم: العمر من 18 إلى 60 عاماً، الوزن لا يقل عن 50 كجم، مرور 90 يوماً على آخر تبرع، الهيموجلوبين في المعدل الطبيعي، وعدم وجود أمراض معدية أو نزلات برد حادة.', true, 100),
  ('sadaqah_dedication', 'صدقة جارية عن روح من', 'تطبيق أثر الخير صدقة جارية عن روح أبي سلامة عبدالمهدي وأختي حنان سلامة، وهو مجاني 100% وخالٍ من الإعلانات للأبد لوجه الله تعالى.', true, 100),
  ('developer_contact', 'التواصل مع المطور محمد سلامة', 'تم تطوير المنصة بواسطة المهندس محمد سلامة، ويمكن التواصل عبر الهاتف أو واتساب على الرقم 01063864546.', true, 90)
on conflict do nothing;

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================

alter table public.donors enable row level security;
alter table public.emergency_requests enable row level security;
alter table public.khatmah_parts enable row level security;
alter table public.assistant_logs enable row level security;
alter table public.assistant_knowledge enable row level security;

-- Donors: Public read for Egypt blood search; authenticated users manage their own row
create policy "Public can view donors"
  on public.donors for select
  using (true);

create policy "Authenticated users insert own donor profile"
  on public.donors for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Authenticated users update own donor profile"
  on public.donors for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Emergency Requests: Public read & insert (community SOS board)
create policy "Public can view emergency requests"
  on public.emergency_requests for select
  using (true);

create policy "Public can create emergency requests"
  on public.emergency_requests for insert
  with check (true);

create policy "Public can mark emergency fulfilled"
  on public.emergency_requests for update
  using (true)
  with check (true);

-- Khatmah Parts: Public read & update for reserving/completing Juz
create policy "Public can view khatmah parts"
  on public.khatmah_parts for select
  using (true);

create policy "Public can update khatmah parts"
  on public.khatmah_parts for update
  using (true)
  with check (true);

create policy "Public can insert khatmah parts"
  on public.khatmah_parts for insert
  with check (true);

-- Assistant Logs & Knowledge
create policy "Public can insert assistant logs"
  on public.assistant_logs for insert
  with check (true);

create policy "Public can update assistant log rating"
  on public.assistant_logs for update
  using (true)
  with check (true);

create policy "Public can read active knowledge"
  on public.assistant_knowledge for select
  using (is_active = true);
