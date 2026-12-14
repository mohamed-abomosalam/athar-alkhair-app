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

-- ============================================================================
-- أثر الخير V9.0 — Idempotent Supabase Migration (supabase_schema_v9.sql)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Digital Waqf & Live Sadaqah Jariyah Tree
create table if not exists public.waqf_pages (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  creator_user_id uuid references auth.users(id) on delete set null,
  parent_code text,
  title text not null,
  honoree_name text not null,
  dedication_type text not null default 'deceased' check (dedication_type in ('deceased','self','parents','general')),
  dua_message text default '',
  dhikr_count bigint not null default 0,
  khatma_juz_count bigint not null default 0,
  blood_actions_count bigint not null default 0,
  direct_referrals bigint not null default 0,
  tree_total_impact bigint not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_waqf_code on public.waqf_pages (code);
create index if not exists idx_waqf_parent on public.waqf_pages (parent_code);

alter table public.waqf_pages enable row level security;

drop policy if exists "Public can view waqf_pages" on public.waqf_pages;
create policy "Public can view waqf_pages"
  on public.waqf_pages for select
  using (true);

drop policy if exists "Public can create waqf_pages" on public.waqf_pages;
create policy "Public can create waqf_pages"
  on public.waqf_pages for insert
  with check (true);

-- Atomic recursive Waqf impact propagation (max depth 10)
create or replace function public.increment_waqf_impact(
  p_code text,
  p_type text,
  p_amount int default 1
)
returns void
language plpgsql
security definer
as $$
declare
  v_curr_code text := trim(p_code);
  v_depth int := 0;
  v_parent text;
begin
  while v_curr_code is not null and v_curr_code <> '' and v_depth < 10 loop
    if v_depth = 0 then
      update public.waqf_pages
      set
        dhikr_count = dhikr_count + case when p_type = 'dhikr' then p_amount else 0 end,
        khatma_juz_count = khatma_juz_count + case when p_type = 'khatma' then p_amount else 0 end,
        blood_actions_count = blood_actions_count + case when p_type = 'blood' then p_amount else 0 end,
        direct_referrals = direct_referrals + case when p_type = 'referral' then p_amount else 0 end,
        tree_total_impact = tree_total_impact + p_amount
      where code = v_curr_code
      returning parent_code into v_parent;
    else
      update public.waqf_pages
      set tree_total_impact = tree_total_impact + p_amount
      where code = v_curr_code
      returning parent_code into v_parent;
    end if;

    exit when not found;
    v_curr_code := v_parent;
    v_depth := v_depth + 1;
  end loop;
end;
$$;

-- 2. Live Shared Family Khatma Rooms
create table if not exists public.khatma_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text unique not null,
  title text not null,
  intention text default '',
  creator_name text not null default 'فاعل خير',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.khatma_juz (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.khatma_rooms(id) on delete cascade,
  juz_number int not null check (juz_number between 1 and 30),
  status text not null default 'available' check (status in ('available','reserved','completed')),
  reader_name text default '',
  updated_at timestamptz not null default now(),
  unique(room_id, juz_number)
);

alter table public.khatma_rooms enable row level security;
alter table public.khatma_juz enable row level security;

drop policy if exists "Public can view khatma_rooms" on public.khatma_rooms;
create policy "Public can view khatma_rooms"
  on public.khatma_rooms for select using (true);

drop policy if exists "Public can create khatma_rooms" on public.khatma_rooms;
create policy "Public can create khatma_rooms"
  on public.khatma_rooms for insert with check (true);

drop policy if exists "Public can update khatma_rooms" on public.khatma_rooms;
create policy "Public can update khatma_rooms"
  on public.khatma_rooms for update using (true) with check (true);

drop policy if exists "Public can view khatma_juz" on public.khatma_juz;
create policy "Public can view khatma_juz"
  on public.khatma_juz for select using (true);

drop policy if exists "Public can insert khatma_juz" on public.khatma_juz;
create policy "Public can insert khatma_juz"
  on public.khatma_juz for insert with check (true);

drop policy if exists "Public can update khatma_juz" on public.khatma_juz;
create policy "Public can update khatma_juz"
  on public.khatma_juz for update using (true) with check (true);

-- Safely enable Realtime on khatma tables
do $$
begin
  alter publication supabase_realtime add table public.khatma_rooms;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.khatma_juz;
exception when duplicate_object then null;
end $$;

-- 3. Blood Bank Radar & 90-Day Health Cooldown Upgrade
alter table public.donors add column if not exists last_donation_date date;
alter table public.donors add column if not exists latitude double precision;
alter table public.donors add column if not exists longitude double precision;
alter table public.donors add column if not exists lives_saved_count int default 0;

create table if not exists public.blood_requests (
  id uuid primary key default gen_random_uuid(),
  blood_type text not null check (blood_type in ('O+','O-','A+','A-','B+','B-','AB+','AB-')),
  hospital text not null,
  city text not null default '',
  contact_phone text not null,
  latitude double precision,
  longitude double precision,
  needed_donors int not null default 1,
  responded_count int not null default 0,
  status text not null default 'open',
  notes text default '',
  created_at timestamptz not null default now()
);

alter table public.blood_requests add column if not exists latitude double precision;
alter table public.blood_requests add column if not exists longitude double precision;
alter table public.blood_requests add column if not exists needed_donors int default 1;
alter table public.blood_requests add column if not exists responded_count int default 0;
alter table public.blood_requests add column if not exists status text default 'open';

create table if not exists public.blood_responses (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.blood_requests(id) on delete cascade,
  donor_user_id uuid references auth.users(id) on delete set null,
  donor_name text not null,
  donor_phone text not null default '',
  created_at timestamptz not null default now()
);

alter table public.blood_requests enable row level security;
alter table public.blood_responses enable row level security;

drop policy if exists "Public can view blood_requests" on public.blood_requests;
create policy "Public can view blood_requests"
  on public.blood_requests for select using (true);

drop policy if exists "Public can insert blood_requests" on public.blood_requests;
create policy "Public can insert blood_requests"
  on public.blood_requests for insert with check (true);

drop policy if exists "Public can update blood_requests" on public.blood_requests;
create policy "Public can update blood_requests"
  on public.blood_requests for update using (true) with check (true);

drop policy if exists "Public can view blood_responses" on public.blood_responses;
create policy "Public can view blood_responses"
  on public.blood_responses for select using (true);

drop policy if exists "Public can insert blood_responses" on public.blood_responses;
create policy "Public can insert blood_responses"
  on public.blood_responses for insert with check (true);

create or replace function public.respond_to_blood_request(
  p_request_id uuid,
  p_donor_name text,
  p_donor_phone text
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_needed int;
  v_responded int;
  v_new_status text;
begin
  insert into public.blood_responses (request_id, donor_user_id, donor_name, donor_phone)
  values (p_request_id, auth.uid(), p_donor_name, p_donor_phone);

  update public.blood_requests
  set
    responded_count = coalesce(responded_count, 0) + 1,
    status = case
      when coalesce(responded_count, 0) + 1 >= coalesce(needed_donors, 1) then 'fulfilled'
      else 'open'
    end
  where id = p_request_id
  returning needed_donors, responded_count, status into v_needed, v_responded, v_new_status;

  if auth.uid() is not null then
    update public.donors
    set lives_saved_count = coalesce(lives_saved_count, 0) + 1
    where user_id = auth.uid();
  end if;

  return jsonb_build_object(
    'needed_donors', v_needed,
    'responded_count', v_responded,
    'status', v_new_status
  );
end;
$$;

-- 4. Silent Goodness Surplus Hub
create table if not exists public.surplus_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  category text not null check (category in ('medical_device','sealed_medicine','books','other')),
  title text not null,
  description text default '',
  city text not null,
  contact_phone text not null,
  contact_whatsapp text default '',
  status text not null default 'available' check (status in ('available','claimed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_surplus_status on public.surplus_items (status, category);

alter table public.surplus_items enable row level security;

drop policy if exists "Public can view surplus_items" on public.surplus_items;
create policy "Public can view surplus_items"
  on public.surplus_items for select using (true);

drop policy if exists "Public can insert surplus_items" on public.surplus_items;
create policy "Public can insert surplus_items"
  on public.surplus_items for insert with check (true);

drop policy if exists "Public can update surplus_items" on public.surplus_items;
create policy "Public can update surplus_items"
  on public.surplus_items for update using (true) with check (true);

