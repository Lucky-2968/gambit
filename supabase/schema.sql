-- =============================================================================
-- Gambit — Supabase PostgreSQL Schema, RLS Policies & New-User Provisioning
-- Run this script in your Supabase Dashboard -> SQL Editor.
-- =============================================================================

-- 1. User Profiles table (1:1 with auth.users)
create table if not exists public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  display_name text not null,
  level integer not null default 1 check (level >= 1),
  exp integer not null default 0 check (exp >= 0),
  elo integer not null default 1000 check (elo >= 0),
  rank_points integer not null default 0 check (rank_points >= 0),
  honor integer not null default 100 check (honor >= 0 and honor <= 100),
  accuracy integer not null default 100 check (accuracy >= 0 and accuracy <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Personal Savings & Stake Vault table (1:1 with auth.users)
create table if not exists public.savings_vault (
  user_id uuid primary key references auth.users (id) on delete cascade,
  available_balance integer not null default 0 check (available_balance >= 0),
  locked_stake integer not null default 0 check (locked_stake >= 0),
  currency text not null default 'INR',
  updated_at timestamptz not null default now()
);

-- 3. Enable Row Level Security (strict per-user isolation via auth.uid())
alter table public.user_profiles enable row level security;
alter table public.savings_vault enable row level security;

-- user_profiles policies
drop policy if exists "Users can view their own profile" on public.user_profiles;
create policy "Users can view their own profile"
  on public.user_profiles
  for select
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.user_profiles;
create policy "Users can insert their own profile"
  on public.user_profiles
  for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.user_profiles;
create policy "Users can update their own profile"
  on public.user_profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- savings_vault policies
drop policy if exists "Users can view their own savings vault" on public.savings_vault;
create policy "Users can view their own savings vault"
  on public.savings_vault
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own savings vault" on public.savings_vault;
create policy "Users can insert their own savings vault"
  on public.savings_vault
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own savings vault" on public.savings_vault;
create policy "Users can update their own savings vault"
  on public.savings_vault
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Collision-safe handle_new_user trigger function
-- Provisions fresh starting stats (Level 1, 0 EXP, 1000 ELO, 0 RP, 100 Honor, 0 Vault)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_username text;
  base_username text;
  final_username text;
  raw_display_name text;
  suffix text;
begin
  raw_username := coalesce(
    new.raw_user_meta_data ->> 'username',
    split_part(coalesce(new.email, ''), '@', 1),
    'player'
  );

  -- Sanitize to lowercase alphanumeric + underscore, max 20 chars before suffix
  base_username := lower(regexp_replace(raw_username, '[^a-zA-Z0-9_]+', '_', 'g'));
  base_username := trim(both '_' from base_username);
  if length(base_username) < 3 then
    base_username := 'player';
  end if;
  base_username := left(base_username, 20);

  final_username := base_username;
  if exists (select 1 from public.user_profiles where username = final_username) then
    suffix := substr(replace(new.id::text, '-', ''), 1, 6);
    final_username := left(base_username, 17) || '_' || suffix;
  end if;

  raw_display_name := nullif(trim(coalesce(
    new.raw_user_meta_data ->> 'display_name',
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    final_username
  )), '');

  insert into public.user_profiles (
    id,
    username,
    display_name,
    level,
    exp,
    elo,
    rank_points,
    honor,
    accuracy
  )
  values (
    new.id,
    final_username,
    coalesce(raw_display_name, final_username),
    1,
    0,
    1000,
    0,
    100,
    100
  )
  on conflict (id) do nothing;

  insert into public.savings_vault (
    user_id,
    available_balance,
    locked_stake,
    currency
  )
  values (
    new.id,
    0,
    0,
    'INR'
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
