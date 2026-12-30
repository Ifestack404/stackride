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
