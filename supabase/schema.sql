-- =============================================================================
-- Gambit — Supabase PostgreSQL Schema, RLS Policies & New-User Provisioning
-- Run this script in your Supabase Dashboard -> SQL Editor.
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. User Profiles table (1:1 with auth.users)
create table if not exists public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  display_name text not null,
  bio text not null default '',
  level integer not null default 1 check (level >= 1),
  exp integer not null default 0 check (exp >= 0),
  elo integer not null default 1000 check (elo >= 0),
  rank_points integer not null default 0 check (rank_points >= 0),
  honor integer not null default 100 check (honor >= 0 and honor <= 100),
  accuracy integer not null default 100 check (accuracy >= 0 and accuracy <= 100),
  wallet_balance integer not null default 0 check (wallet_balance >= 0),
  room_credits integer not null default 0 check (room_credits >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe migrations for existing installations
alter table public.user_profiles add column if not exists bio text not null default '';
alter table public.user_profiles add column if not exists wallet_balance integer not null default 0;
alter table public.user_profiles add column if not exists room_credits integer not null default 0;

-- 2. Personal Savings & Stake Vault table (1:1 with auth.users)
create table if not exists public.savings_vault (
  user_id uuid primary key references auth.users (id) on delete cascade,
  available_balance integer not null default 0 check (available_balance >= 0),
  locked_stake integer not null default 0 check (locked_stake >= 0),
  currency text not null default 'INR',
  updated_at timestamptz not null default now()
);

-- 3. Custom & Saved Challenge Blueprints
create table if not exists public.blueprints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  category text not null default 'TECH & ENGINEERING',
  elo_requirement integer not null default 1000 check (elo_requirement >= 0),
  difficulty text not null default 'Standard' check (difficulty in ('Standard', 'Hard', 'Extreme', 'Mythic')),
  duration_minutes integer not null default 45 check (duration_minutes > 0),
  default_stake integer not null default 0 check (default_stake >= 0),
  track_type text not null default 'Track 1 Checkpoint Proof (EXIF + UTC)',
  completion_rate text not null default '100%',
  description text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_blueprints_user_id on public.blueprints (user_id, created_at desc);

-- 4. Public & Private Arena Rooms
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text not null default '',
  category text not null default 'DEEP WORK',
  difficulty text not null default 'Hard' check (difficulty in ('Standard', 'Hard', 'Extreme', 'Mythic')),
  duration_minutes integer not null default 45 check (duration_minutes > 0),
  default_stake integer not null default 100 check (default_stake >= 0),
  elo_floor integer not null default 1000 check (elo_floor >= 0),
  max_seats integer not null default 10 check (max_seats >= 2 and max_seats <= 50),
  is_public boolean not null default true,
  creator_id uuid not null references public.user_profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_rooms_public_created on public.rooms (is_public, created_at desc);
create index if not exists idx_rooms_code on public.rooms (code);

-- 5. Room Memberships / Cohort Seats
create table if not exists public.room_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.user_profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('host', 'member')),
  seat_number integer not null default 1 check (seat_number >= 1),
  active_challenge text not null default 'Calibration Sprint',
  stake_amount integer not null default 0 check (stake_amount >= 0),
  status text not null default 'Open Challenge' check (status in ('Active Sprint', 'Checkpoint Due', 'Open Challenge')),
  joined_at timestamptz not null default now(),
  unique (room_id, user_id)
);

create index if not exists idx_room_members_room_id on public.room_members (room_id, seat_number);
create index if not exists idx_room_members_user_id on public.room_members (user_id);

-- 6. Runs & Standing Ledger (active/completed/forfeited runs + audit events)
create table if not exists public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  blueprint_id uuid references public.blueprints (id) on delete set null,
  room_id uuid references public.rooms (id) on delete set null,
  title text not null,
  category text not null default 'DEEP WORK',
  difficulty text not null default 'Standard',
  target_seconds integer not null default 1500 check (target_seconds > 0),
  elapsed_seconds integer not null default 0 check (elapsed_seconds >= 0),
  stake_amount integer not null default 0 check (stake_amount >= 0),
  stake_locked boolean not null default false,
  checkpoints_count integer not null default 0 check (checkpoints_count >= 0),
  status text not null default 'active' check (status in ('active', 'completed', 'forfeited', 'audit')),
  event_type text not null default 'Challenge Start',
  summary text not null default '',
  amount_delta integer not null default 0,
  elo_delta integer not null default 0,
  honor_delta integer not null default 0,
  tx_hash text not null default '',
  timestamp_utc text not null default '',
  -- New fields for Items 2-6
  match_mode text not null default 'personal' check (match_mode in ('personal', 'online')),
  proof_media_url text,
  proof_media_type text check (proof_media_type in ('image', 'video')),
  verdict text check (verdict in ('Brilliant', 'Great', 'Solid', 'Inaccuracy', 'Mistake', 'Blunder')),
  verdict_breakdown text,
  forfeit_reason text,
  forfeit_advice text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_runs_user_created on public.runs (user_id, created_at desc);

-- 7. Friendships (Requests, Accepted Friends, Declined)
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.user_profiles (id) on delete cascade,
  addressee_id uuid not null references public.user_profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> addressee_id)
);

create unique index if not exists idx_friendships_unique_pair
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

create index if not exists idx_friendships_requester on public.friendships (requester_id);
create index if not exists idx_friendships_addressee on public.friendships (addressee_id);

-- =============================================================================
-- Security Definer Helpers (prevent circular RLS recursion between rooms & members)
-- =============================================================================
create or replace function public.is_room_member(p_room_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.room_members
    where room_id = p_room_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_room_public_or_creator(p_room_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.rooms
    where id = p_room_id and (is_public = true or creator_id = auth.uid())
  );
$$;

-- Join a private (or public) room cleanly by its exact invite code
create or replace function public.join_room_by_code(p_code text, p_challenge text default 'Calibration Sprint')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_user_elo integer;
  v_count integer;
  v_next_seat integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_room
  from public.rooms
  where upper(code) = upper(trim(p_code))
  limit 1;

  if not found then
    raise exception 'Room code not found';
  end if;

  if exists (
    select 1 from public.room_members
    where room_id = v_room.id and user_id = auth.uid()
  ) then
    return v_room.id;
  end if;

  select elo into v_user_elo from public.user_profiles where id = auth.uid();
  if coalesce(v_user_elo, 1000) < v_room.elo_floor then
    raise exception 'Requires at least % ELO to join this room', v_room.elo_floor;
  end if;

  select count(*), coalesce(max(seat_number), 0) + 1
  into v_count, v_next_seat
  from public.room_members
  where room_id = v_room.id;

  if v_count >= v_room.max_seats then
    raise exception 'Room is at full seat capacity';
  end if;

  insert into public.room_members (
    room_id, user_id, role, seat_number, active_challenge, stake_amount, status
  ) values (
    v_room.id, auth.uid(), 'member', v_next_seat, coalesce(nullif(trim(p_challenge), ''), v_room.name), v_room.default_stake, 'Open Challenge'
  )
  on conflict (room_id, user_id) do nothing;

  return v_room.id;
end;
$$;

-- =============================================================================
-- Enable Row Level Security & Policies
-- =============================================================================
alter table public.user_profiles enable row level security;
alter table public.savings_vault enable row level security;
alter table public.blueprints enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.runs enable row level security;
alter table public.friendships enable row level security;

-- user_profiles policies (authenticated users can search competitors/friends; only owner mutates)
drop policy if exists "Users can view their own profile" on public.user_profiles;
drop policy if exists "Authenticated users can view profiles" on public.user_profiles;
create policy "Authenticated users can view profiles"
  on public.user_profiles
  for select
  to authenticated
  using (true);

drop policy if exists "Users can insert their own profile" on public.user_profiles;
create policy "Users can insert their own profile"
  on public.user_profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.user_profiles;
create policy "Users can update their own profile"
  on public.user_profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- savings_vault policies
drop policy if exists "Users can view their own savings vault" on public.savings_vault;
create policy "Users can view their own savings vault"
  on public.savings_vault
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own savings vault" on public.savings_vault;
create policy "Users can insert their own savings vault"
  on public.savings_vault
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own savings vault" on public.savings_vault;
create policy "Users can update their own savings vault"
  on public.savings_vault
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- blueprints policies
drop policy if exists "Users can view their own blueprints" on public.blueprints;
create policy "Users can view their own blueprints"
  on public.blueprints
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own blueprints" on public.blueprints;
create policy "Users can insert their own blueprints"
  on public.blueprints
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own blueprints" on public.blueprints;
create policy "Users can update their own blueprints"
  on public.blueprints
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own blueprints" on public.blueprints;
create policy "Users can delete their own blueprints"
  on public.blueprints
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- runs policies
drop policy if exists "Users can view their own runs" on public.runs;
create policy "Users can view their own runs"
  on public.runs
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own runs" on public.runs;
create policy "Users can insert their own runs"
  on public.runs
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own runs" on public.runs;
create policy "Users can update their own runs"
  on public.runs
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own runs" on public.runs;
create policy "Users can delete their own runs"
  on public.runs
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- friendships policies
drop policy if exists "Users can view their friendships" on public.friendships;
create policy "Users can view their friendships"
  on public.friendships
  for select
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "Users can send friend requests" on public.friendships;
create policy "Users can send friend requests"
  on public.friendships
  for insert
  to authenticated
  with check (auth.uid() = requester_id and requester_id <> addressee_id);

drop policy if exists "Users can respond to friendships" on public.friendships;
create policy "Users can respond to friendships"
  on public.friendships
  for update
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id)
  with check (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "Users can remove friendships" on public.friendships;
create policy "Users can remove friendships"
  on public.friendships
  for delete
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- rooms policies
drop policy if exists "Users can view public or joined rooms" on public.rooms;
create policy "Users can view public or joined rooms"
  on public.rooms
  for select
  to authenticated
  using (
    is_public = true
    or creator_id = auth.uid()
    or public.is_room_member(id)
  );

drop policy if exists "Users can create rooms" on public.rooms;
create policy "Users can create rooms"
  on public.rooms
  for insert
  to authenticated
  with check (auth.uid() = creator_id);

drop policy if exists "Creators can update rooms" on public.rooms;
create policy "Creators can update rooms"
  on public.rooms
  for update
  to authenticated
  using (auth.uid() = creator_id)
  with check (auth.uid() = creator_id);

drop policy if exists "Creators can delete rooms" on public.rooms;
create policy "Creators can delete rooms"
  on public.rooms
  for delete
  to authenticated
  using (auth.uid() = creator_id);

-- room_members policies
drop policy if exists "Users can view room members for visible rooms" on public.room_members;
create policy "Users can view room members for visible rooms"
  on public.room_members
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_room_public_or_creator(room_id)
    or public.is_room_member(room_id)
  );

drop policy if exists "Users can join public rooms or rooms they created" on public.room_members;
create policy "Users can join public rooms or rooms they created"
  on public.room_members
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and public.is_room_public_or_creator(room_id)
  );

drop policy if exists "Users can update their own room membership" on public.room_members;
create policy "Users can update their own room membership"
  on public.room_members
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can leave or hosts can remove room members" on public.room_members;
create policy "Users can leave or hosts can remove room members"
  on public.room_members
  for delete
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.rooms r
      where r.id = room_members.room_id and r.creator_id = auth.uid()
    )
  );

-- =============================================================================
-- Collision-safe handle_new_user trigger function
-- Provisions fresh starting stats (Level 1, 0 EXP, 1000 ELO, 0 RP, 100 Honor, 0 Vault, 0 Room Credits)
-- =============================================================================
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
    bio,
    level,
    exp,
    elo,
    rank_points,
    honor,
    accuracy,
    wallet_balance,
    room_credits
  )
  values (
    new.id,
    final_username,
    coalesce(raw_display_name, final_username),
    '',
    1,
    0,
    1000,
    0,
    100,
    100,
    0,
    0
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
