-- StackRide payments + loyalty (run in Supabase SQL Editor)
-- Safe to re-run. Payments are inserted by the client only AFTER
-- api/paystack-verify.js confirms success + amount + currency server-side.
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  reference text unique not null,
  purpose text not null check (purpose in ('wallet','ride')),
  amount_ngn int not null check (amount_ngn > 0),
  currency text not null default 'NGN',
  channel text,
  status text not null default 'success',
  paid_at timestamptz,
  created_at timestamptz default now()
);
create table if not exists public.loyalty_points (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points int not null default 0 check (points >= 0),
  updated_at timestamptz default now()
);
alter table public.payments enable row level security;
alter table public.loyalty_points enable row level security;
drop policy if exists "own payments select" on public.payments;
drop policy if exists "own payments insert" on public.payments;
drop policy if exists "own points" on public.loyalty_points;
create policy "own payments select" on public.payments
  for select using (auth.uid() = user_id);
create policy "own payments insert" on public.payments
  for insert with check (auth.uid() = user_id);
create policy "own points" on public.loyalty_points
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
