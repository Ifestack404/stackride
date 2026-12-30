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
