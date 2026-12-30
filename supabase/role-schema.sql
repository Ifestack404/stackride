-- StackRide account role: every account is a Rider or a Driver.
-- Run in Supabase SQL Editor. Safe to re-run.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text, avatar_url text, phone text, city text default 'lagos',
  role text not null default 'rider' check (role in ('rider','driver')),
  created_at timestamptz default now()
);
alter table public.profiles
  add column if not exists role text not null default 'rider';
update public.profiles set role = 'rider'
  where role is null or role not in ('rider','driver');
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('rider','driver'));
create index if not exists profiles_role_idx on public.profiles(role);
alter table public.profiles enable row level security;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all
  using (auth.uid() = id) with check (auth.uid() = id);
