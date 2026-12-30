-- StackRide full profile management (run in Supabase SQL Editor). Safe to re-run.
-- Adds profile columns + public avatars storage bucket with own-folder policies.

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
