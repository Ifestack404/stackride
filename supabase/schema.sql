-- StackRide schema (run in Supabase SQL Editor when connecting a real backend)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text, avatar_url text, phone text, city text default 'lagos',
  created_at timestamptz default now()
);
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
