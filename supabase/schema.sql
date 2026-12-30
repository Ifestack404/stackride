-- StackRide schema (run in Supabase SQL Editor when connecting a real backend)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text, avatar_url text, phone text, city text default 'lagos',
  role text not null default 'rider' check (role in ('rider','driver')),
  created_at timestamptz default now()
);
-- Account role for existing installs (also in supabase/role-schema.sql)
alter table public.profiles
  add column if not exists role text not null default 'rider';
update public.profiles set role = 'rider'
  where role is null or role not in ('rider','driver');
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('rider','driver'));
create index if not exists profiles_role_idx on public.profiles(role);
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid references auth.users(id) on delete set null,
  driver_name text, car_class text, pickup text, dropoff text,
  fare_ngn int, status text default 'completed', rating int,
  created_at timestamptz default now()
);
create table if not exists public.saved_places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  label text, place_name text, lat double precision, lng double precision,
  created_at timestamptz default now()
);
alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.saved_places enable row level security;
create policy "own profile" on public.profiles for all using (auth.uid()=id) with check (auth.uid()=id);
create policy "own trips" on public.trips for all using (auth.uid()=rider_id) with check (auth.uid()=rider_id);
create policy "own places" on public.saved_places for all using (auth.uid()=user_id) with check (auth.uid()=user_id);

-- Payments + loyalty (also in supabase/payments-schema.sql)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  reference text unique not null,
  purpose text not null check (purpose in ('wallet','ride')),
  amount_ngn int not null check (amount_ngn > 0),
  currency text not null default 'NGN',
  channel text, status text not null default 'success',
  paid_at timestamptz, created_at timestamptz default now()
);
create table if not exists public.loyalty_points (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points int not null default 0 check (points >= 0),
  updated_at timestamptz default now()
);
alter table public.payments enable row level security;
alter table public.loyalty_points enable row level security;
create policy "own payments select" on public.payments for select using (auth.uid()=user_id);
create policy "own payments insert" on public.payments for insert with check (auth.uid()=user_id);
create policy "own points" on public.loyalty_points for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
-- StackRide real-launch tables (run in Supabase SQL Editor). Safe to re-run.
-- Push tokens (Firebase FCM)
create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  token text unique not null,
  platform text not null default 'web',
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- Live driver GPS (Supabase Realtime)
create table if not exists public.driver_locations (
  driver_key text primary key,
  driver_id uuid references auth.users(id) on delete set null,
  lat double precision not null, lng double precision not null,
  heading double precision, status text not null default 'online',
  updated_at timestamptz default now()
);
-- Driver KYC (status only — never store raw NIN/BVN/licence numbers here)
create table if not exists public.driver_kyc (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  provider text, id_type text, reference text,
  status text not null default 'pending' check (status in ('pending','verified','failed')),
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- Driver payout requests (Paystack split/transfer)
create table if not exists public.payout_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  amount_ngn int not null check (amount_ngn > 0),
  bank_code text, account_last4 text, reference text,
  status text not null default 'queued' check (status in ('queued','processing','paid','failed')),
  test_mode boolean not null default true,
  created_at timestamptz default now()
);
alter table public.push_tokens enable row level security;
alter table public.driver_locations enable row level security;
alter table public.driver_kyc enable row level security;
alter table public.payout_requests enable row level security;
drop policy if exists "own push tokens" on public.push_tokens;
drop policy if exists "driver loc read" on public.driver_locations;
drop policy if exists "driver loc write" on public.driver_locations;
drop policy if exists "own kyc" on public.driver_kyc;
drop policy if exists "own payouts" on public.payout_requests;
create policy "own push tokens" on public.push_tokens for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- Riders must read the assigned driver's position; demo allows public read of
-- position rows (no personal data). Tighten to trip participants at launch.
create policy "driver loc read" on public.driver_locations for select using (true);
create policy "driver loc write" on public.driver_locations for all
  using (auth.uid() = driver_id) with check (auth.uid() = driver_id);
create policy "own kyc" on public.driver_kyc for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own payouts" on public.payout_requests for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- Realtime for live GPS (ignore error if already added)
do $$ begin
  alter publication supabase_realtime add table public.driver_locations;
exception when duplicate_object then null; end $$;

-- Full profile management + avatars bucket (also in supabase/profile-schema.sql)

alter table public.profiles
  add column if not exists bio text,
  add column if not exists phone_verified boolean not null default false,
  add column if not exists home_address text,
  add column if not exists work_address text,
  add column if not exists emergency_contact jsonb not null default '{}'::jsonb,
  add column if not exists preferences jsonb not null default '{}'::jsonb,
  add column if not exists driver_profile jsonb not null default '{}'::jsonb,
  add column if not exists updated_at timestamptz default now();

-- Role column (also in supabase/role-schema.sql)
alter table public.profiles
  add column if not exists role text not null default 'rider';
update public.profiles set role = 'rider'
  where role is null or role not in ('rider','driver');
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('rider','driver'));

alter table public.profiles enable row level security;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all
  using (auth.uid() = id) with check (auth.uid() = id);

-- Avatar storage: public bucket, each user writes only their own folder
-- (path: <user-id>/avatar.jpg, written by src/supabase.js uploadAvatar).
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "avatars public read" on storage.objects;
drop policy if exists "avatars own insert" on storage.objects;
drop policy if exists "avatars own update" on storage.objects;
drop policy if exists "avatars own delete" on storage.objects;
create policy "avatars public read" on storage.objects for select
  using (bucket_id = 'avatars');
create policy "avatars own insert" on storage.objects for insert
  with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "avatars own update" on storage.objects for update
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "avatars own delete" on storage.objects for delete
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);
