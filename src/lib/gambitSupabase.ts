import type { User } from '@supabase/supabase-js';
import { deriveTierLabel, normalizeUsername } from '../data/initialData';
import {
  ArenaRoom,
  AuditEntry,
  BlueprintItem,
  Challenge,
  FriendshipRecord,
  PublicProfileSummary,
  RoomSeat,
  UserAccount,
} from '../types';
import { supabase } from './supabase';

export interface HydratedUserBundle {
  account: UserAccount;
  activeChallenge: Challenge | null;
  activeRunId: string | null;
  auditEntries: AuditEntry[];
  customBlueprints: BlueprintItem[];
  friendships: FriendshipRecord[];
  myRooms: ArenaRoom[];
  publicRooms: ArenaRoom[];
  activeRoomId: string | null;
  activeRoomSeats: RoomSeat[];
}

function sanitizePostgrestQuery(raw: string): string {
  return raw.replace(/[%_,().*\\]/g, ' ').trim().slice(0, 64);
}

function isUuid(val: string | null | undefined): val is string {
  return Boolean(
    val &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val)
  );
}

function formatUtcTimestamp(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return 'UTC 00:00:00';
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `UTC ${hh}:${mm}:${ss}`;
}

export async function ensureAndLoadUserBundle(authUser: User): Promise<HydratedUserBundle | null> {
  if (!supabase) return null;

  // 1. Fetch or create user_profiles row
  let { data: profile, error: profileErr } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  if (profileErr) {
    console.error('Failed loading user profile:', profileErr);
  }

  if (!profile) {
    const rawDisplay =
      authUser.user_metadata?.display_name ||
      authUser.user_metadata?.full_name ||
      authUser.user_metadata?.name ||
      authUser.email?.split('@')[0] ||
      'Competitor';
    const baseUsername = normalizeUsername(
      authUser.user_metadata?.username || authUser.email?.split('@')[0] || rawDisplay,
      'member'
    );
    const fallbackUsername = `${baseUsername.slice(0, 17)}_${authUser.id.replace(/-/g, '').slice(0, 6)}`;

    const basePayload = {
      id: authUser.id,
      username: baseUsername,
      display_name: String(rawDisplay).trim() || baseUsername,
      bio: '',
      level: 1,
      exp: 0,
      elo: 1000,
      rank_points: 0,
      honor: 100,
      accuracy: 100,
      wallet_balance: 0,
      room_credits: 0,
    };

    let insertRes = await supabase
      .from('user_profiles')
      .insert(basePayload)
      .select('*')
      .single();

    if (insertRes.error && insertRes.error.code === '23505') {
      insertRes = await supabase
        .from('user_profiles')
        .insert({ ...basePayload, username: fallbackUsername })
        .select('*')
        .single();
    }

    if (insertRes.error) {
      // Another concurrent call or trigger may have inserted it; fetch once more
      const retry = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();
      profile = retry.data;
    } else {
      profile = insertRes.data;
    }

    await supabase
      .from('savings_vault')
      .upsert(
        {
          user_id: authUser.id,
          available_balance: 0,
          locked_stake: 0,
          currency: 'INR',
        },
        { onConflict: 'user_id' }
      );
  }

  // 2. Fetch savings_vault to reconcile wallet balance if needed
  const { data: vault } = await supabase
    .from('savings_vault')
    .select('available_balance, locked_stake')
    .eq('user_id', authUser.id)
    .maybeSingle();

  const resolvedLevel = Number(profile?.level ?? 1);
  const resolvedElo = Number(profile?.elo ?? 1000);
  const resolvedWallet = Number(
    profile?.wallet_balance ?? vault?.available_balance ?? 0
  );
  const resolvedRoomCredits = Number(profile?.room_credits ?? 0);

  const account: UserAccount = {
    id: authUser.id,
    displayName:
      profile?.display_name ||
      authUser.user_metadata?.full_name ||
      authUser.user_metadata?.name ||
      authUser.email?.split('@')[0] ||
      'Competitor',
    username: profile?.username || normalizeUsername(authUser.email?.split('@')[0] || 'member'),
    email: authUser.email || '',
    bio: profile?.bio || '',
    mode:
      authUser.app_metadata?.provider === 'google' ? 'google' : 'signed_in',
    level: resolvedLevel,
    exp: Number(profile?.exp ?? 0),
    elo: resolvedElo,
    rp: Number(profile?.rank_points ?? 0),
    honor: Number(profile?.honor ?? 100),
    accuracy: Number(profile?.accuracy ?? 100),
    walletBalance: resolvedWallet,
    roomCredits: resolvedRoomCredits,
    tierLabel: deriveTierLabel(resolvedElo, resolvedLevel),
  };

  // 3. Load runs & build active challenge + audit history
  const { data: runsRows } = await supabase
    .from('runs')
    .select('*')
    .eq('user_id', authUser.id)
    .order('created_at', { ascending: false })
    .limit(100);

  const runs = runsRows ?? [];
  const latestActiveRun = runs.find((r) => r.status === 'active') ?? null;

  const activeChallenge: Challenge | null = latestActiveRun
    ? {
        id: latestActiveRun.id,
        title: latestActiveRun.title,
        category: latestActiveRun.category || 'DEEP WORK',
        ratingTier: `${resolvedElo} · ${latestActiveRun.difficulty || 'Standard'}`,
        difficulty: latestActiveRun.difficulty || 'Standard',
        levelBadge: `Level ${account.level} · ${account.exp} EXP`,
        targetSeconds: Number(latestActiveRun.target_seconds ?? 1500),
        elapsedSeconds: Number(latestActiveRun.elapsed_seconds ?? 0),
        ghostPacePercent: 75,
        stakeAmount: Number(latestActiveRun.stake_amount ?? 100),
        stakeLocked: Boolean(latestActiveRun.stake_locked),
        isRunning: false,
        forfeited: false,
        checkpointsCount: Number(latestActiveRun.checkpoints_count ?? 0),
        matchMode: 'personal',
      }
    : null;

  const auditEntries: AuditEntry[] = runs
    .filter((r) => Boolean(r.summary || r.event_type))
    .map((r) => ({
      id: r.id,
      timestampUtc: r.timestamp_utc || formatUtcTimestamp(r.created_at),
      type: (r.event_type as AuditEntry['type']) || 'Challenge Start',
      summary: r.summary || `${r.title} (${r.status})`,
      amountDelta: Number(r.amount_delta ?? 0),
      eloDelta: Number(r.elo_delta ?? 0),
      honorDelta: Number(r.honor_delta ?? 0),
      txHash: r.tx_hash || `0x${String(r.id).replace(/-/g, '').slice(0, 4).toUpperCase()}...SYNC`,
    }));

  // 4. Load custom blueprints
  const { data: bpRows } = await supabase
    .from('blueprints')
    .select('*')
    .eq('user_id', authUser.id)
    .order('created_at', { ascending: false });

  const customBlueprints: BlueprintItem[] = (bpRows ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    category: row.category,
    eloRequirement: Number(row.elo_requirement ?? 1000),
    difficulty: (row.difficulty as BlueprintItem['difficulty']) || 'Standard',
    durationMinutes: Number(row.duration_minutes ?? 45),
    defaultStake: Number(row.default_stake ?? 0),
    trackType: row.track_type || 'Track 1 Checkpoint Proof (EXIF + UTC)',
    completionRate: row.completion_rate || '100%',
    description: row.description || '',
    isCustom: true,
  }));

  // 5. Load friendships and rooms in parallel
  const [friendships, myRooms, publicRooms] = await Promise.all([
    fetchFriendshipsBundle(authUser.id),
    fetchMyRooms(authUser.id),
    fetchPublicRooms('', authUser.id),
  ]);

  const activeRoomId = myRooms[0]?.id ?? null;
  const activeRoomSeats = activeRoomId ? await fetchRoomSeats(activeRoomId) : [];

  return {
    account,
    activeChallenge,
    activeRunId: latestActiveRun?.id ?? null,
    auditEntries,
    customBlueprints,
    friendships,
    myRooms,
    publicRooms,
    activeRoomId,
    activeRoomSeats,
  };
}

export async function updateUserProfileInDb(
  userId: string,
  patch: {
    displayName?: string;
    username?: string;
    bio?: string;
    level?: number;
    exp?: number;
    elo?: number;
    rp?: number;
    honor?: number;
    accuracy?: number;
    walletBalance?: number;
    roomCredits?: number;
    lockedStake?: number;
  }
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !isUuid(userId)) return { ok: false };

  const profileUpdate: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.displayName !== undefined) profileUpdate.display_name = patch.displayName;
  if (patch.username !== undefined) profileUpdate.username = patch.username;
  if (patch.bio !== undefined) profileUpdate.bio = patch.bio;
  if (patch.level !== undefined) profileUpdate.level = patch.level;
  if (patch.exp !== undefined) profileUpdate.exp = patch.exp;
  if (patch.elo !== undefined) profileUpdate.elo = patch.elo;
  if (patch.rp !== undefined) profileUpdate.rank_points = patch.rp;
  if (patch.honor !== undefined) profileUpdate.honor = patch.honor;
  if (patch.accuracy !== undefined) profileUpdate.accuracy = patch.accuracy;
  if (patch.walletBalance !== undefined) profileUpdate.wallet_balance = patch.walletBalance;
  if (patch.roomCredits !== undefined) profileUpdate.room_credits = patch.roomCredits;

  const { error } = await supabase
    .from('user_profiles')
    .update(profileUpdate)
    .eq('id', userId);

  if (error) {
    return { ok: false, error: error.message };
  }

  if (patch.walletBalance !== undefined || patch.lockedStake !== undefined) {
    const vaultPayload: Record<string, unknown> = {
      user_id: userId,
      updated_at: new Date().toISOString(),
    };
    if (patch.walletBalance !== undefined) vaultPayload.available_balance = patch.walletBalance;
    if (patch.lockedStake !== undefined) vaultPayload.locked_stake = patch.lockedStake;
    await supabase.from('savings_vault').upsert(vaultPayload, { onConflict: 'user_id' });
  }

  return { ok: true };
}

export async function insertRunInDb(
  userId: string,
  params: {
    title: string;
    category: string;
    difficulty: string;
    targetSeconds: number;
    elapsedSeconds: number;
    stakeAmount: number;
    stakeLocked: boolean;
    checkpointsCount: number;
    status: 'active' | 'completed' | 'forfeited' | 'audit';
    eventType: AuditEntry['type'];
    summary: string;
    amountDelta: number;
    eloDelta: number;
    honorDelta: number;
    txHash: string;
    timestampUtc: string;
    blueprintId?: string | null;
    roomId?: string | null;
  }
): Promise<string | null> {
  if (!supabase || !isUuid(userId)) return null;

  const { data, error } = await supabase
    .from('runs')
    .insert({
      user_id: userId,
      blueprint_id: isUuid(params.blueprintId) ? params.blueprintId : null,
      room_id: isUuid(params.roomId) ? params.roomId : null,
      title: params.title,
      category: params.category,
      difficulty: params.difficulty,
      target_seconds: Math.max(1, params.targetSeconds),
      elapsed_seconds: Math.max(0, params.elapsedSeconds),
      stake_amount: Math.max(0, params.stakeAmount),
      stake_locked: params.stakeLocked,
      checkpoints_count: Math.max(0, params.checkpointsCount),
      status: params.status,
      event_type: params.eventType,
      summary: params.summary,
      amount_delta: params.amountDelta,
      elo_delta: params.eloDelta,
      honor_delta: params.honorDelta,
      tx_hash: params.txHash,
      timestamp_utc: params.timestampUtc,
    })
    .select('id')
    .single();

  if (error) {
    console.error('Failed inserting run:', error);
    return null;
  }
  return data?.id ?? null;
}

export async function updateRunInDb(
  runId: string | null,
  userId: string,
  patch: {
    elapsedSeconds?: number;
    stakeAmount?: number;
    stakeLocked?: boolean;
    checkpointsCount?: number;
    status?: 'active' | 'completed' | 'forfeited' | 'audit';
    summary?: string;
    amountDelta?: number;
    eloDelta?: number;
    honorDelta?: number;
  }
): Promise<void> {
  if (!supabase || !isUuid(runId) || !isUuid(userId)) return;

  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.elapsedSeconds !== undefined) updatePayload.elapsed_seconds = patch.elapsedSeconds;
  if (patch.stakeAmount !== undefined) updatePayload.stake_amount = patch.stakeAmount;
  if (patch.stakeLocked !== undefined) updatePayload.stake_locked = patch.stakeLocked;
  if (patch.checkpointsCount !== undefined) updatePayload.checkpoints_count = patch.checkpointsCount;
  if (patch.status !== undefined) updatePayload.status = patch.status;
  if (patch.summary !== undefined) updatePayload.summary = patch.summary;
  if (patch.amountDelta !== undefined) updatePayload.amount_delta = patch.amountDelta;
  if (patch.eloDelta !== undefined) updatePayload.elo_delta = patch.eloDelta;
  if (patch.honorDelta !== undefined) updatePayload.honor_delta = patch.honorDelta;

  const { error } = await supabase
    .from('runs')
    .update(updatePayload)
    .eq('id', runId)
    .eq('user_id', userId);

  if (error) {
    console.error('Failed updating run:', error);
  }
}

export async function insertBlueprintInDb(
  userId: string,
  bp: Omit<BlueprintItem, 'id'>
): Promise<BlueprintItem | null> {
  if (!supabase || !isUuid(userId)) return null;

  const { data, error } = await supabase
    .from('blueprints')
    .insert({
      user_id: userId,
      title: bp.title,
      category: bp.category,
      elo_requirement: bp.eloRequirement,
      difficulty: bp.difficulty,
      duration_minutes: bp.durationMinutes,
      default_stake: bp.defaultStake,
      track_type: bp.trackType,
      completion_rate: bp.completionRate,
      description: bp.description,
    })
    .select('*')
    .single();

  if (error || !data) {
    console.error('Failed saving blueprint:', error);
    return null;
  }

  return {
    id: data.id,
    title: data.title,
    category: data.category,
    eloRequirement: Number(data.elo_requirement),
    difficulty: data.difficulty,
    durationMinutes: Number(data.duration_minutes),
    defaultStake: Number(data.default_stake),
    trackType: data.track_type,
    completionRate: data.completion_rate,
    description: data.description,
    isCustom: true,
  };
}

// =============================================================================
// Friend Discovery & Friendships
// =============================================================================

export async function searchUserProfiles(
  query: string,
  currentUserId: string
): Promise<PublicProfileSummary[]> {
  if (!supabase || !isUuid(currentUserId)) return [];

  const clean = sanitizePostgrestQuery(query);
  let req = supabase
    .from('user_profiles')
    .select('id, username, display_name, bio, level, elo, honor, accuracy')
    .neq('id', currentUserId)
    .order('elo', { ascending: false })
    .limit(15);

  if (clean.length > 0) {
    req = req.or(`username.ilike.%${clean}%,display_name.ilike.%${clean}%`);
  }

  const { data, error } = await req;
  if (error) {
    console.error('Failed searching user profiles:', error);
    return [];
  }

  return (data ?? []).map((p) => ({
    id: p.id,
    username: p.username,
    displayName: p.display_name,
    bio: p.bio || '',
    level: Number(p.level ?? 1),
    elo: Number(p.elo ?? 1000),
    honor: Number(p.honor ?? 100),
    accuracy: Number(p.accuracy ?? 100),
  }));
}

export async function fetchFriendshipsBundle(currentUserId: string): Promise<FriendshipRecord[]> {
  if (!supabase || !isUuid(currentUserId)) return [];

  const { data: rows, error } = await supabase
    .from('friendships')
    .select('*')
    .or(`requester_id.eq.${currentUserId},addressee_id.eq.${currentUserId}`)
    .order('updated_at', { ascending: false });

  if (error || !rows || rows.length === 0) return [];

  const counterpartIds = Array.from(
    new Set(
      rows.map((r) => (r.requester_id === currentUserId ? r.addressee_id : r.requester_id))
    )
  );

  const { data: profiles } = await supabase
    .from('user_profiles')
    .select('id, username, display_name, bio, level, elo, honor, accuracy')
    .in('id', counterpartIds);

  const profileMap = new Map<string, PublicProfileSummary>();
  for (const p of profiles ?? []) {
    profileMap.set(p.id, {
      id: p.id,
      username: p.username,
      displayName: p.display_name,
      bio: p.bio || '',
      level: Number(p.level ?? 1),
      elo: Number(p.elo ?? 1000),
      honor: Number(p.honor ?? 100),
      accuracy: Number(p.accuracy ?? 100),
    });
  }

  return rows
    .filter((r) => r.status !== 'declined')
    .map((r) => {
      const otherId = r.requester_id === currentUserId ? r.addressee_id : r.requester_id;
      const friend = profileMap.get(otherId) ?? {
        id: otherId,
        username: 'competitor',
        displayName: 'Competitor',
        bio: '',
        level: 1,
        elo: 1000,
        honor: 100,
        accuracy: 100,
      };
      return {
        id: r.id,
        requesterId: r.requester_id,
        addresseeId: r.addressee_id,
        status: r.status,
        createdAt: r.created_at,
        friend,
      };
    });
}

export async function sendFriendRequestInDb(
  currentUserId: string,
  targetUserId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !isUuid(currentUserId) || !isUuid(targetUserId)) {
    return { ok: false, error: 'Sign in with a verified account to add friends.' };
  }
  if (currentUserId === targetUserId) {
    return { ok: false, error: 'You cannot add yourself.' };
  }

  // Check if a relationship already exists in either direction
  const { data: existing } = await supabase
    .from('friendships')
    .select('*')
    .or(
      `and(requester_id.eq.${currentUserId},addressee_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},addressee_id.eq.${currentUserId})`
    )
    .maybeSingle();

  if (existing) {
    if (existing.status === 'accepted') {
      return { ok: false, error: 'Already in your friends list.' };
    }
    if (existing.status === 'pending') {
      return { ok: false, error: 'Friend request already pending.' };
    }
    const { error: resetErr } = await supabase
      .from('friendships')
      .update({
        requester_id: currentUserId,
        addressee_id: targetUserId,
        status: 'pending',
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id);
    return resetErr ? { ok: false, error: resetErr.message } : { ok: true };
  }

  const { error } = await supabase.from('friendships').insert({
    requester_id: currentUserId,
    addressee_id: targetUserId,
    status: 'pending',
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function respondFriendRequestInDb(
  friendshipId: string,
  status: 'accepted' | 'declined'
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !isUuid(friendshipId)) return { ok: false };

  const { error } = await supabase
    .from('friendships')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', friendshipId);

  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function removeFriendshipInDb(
  friendshipId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !isUuid(friendshipId)) return { ok: false };

  const { error } = await supabase
    .from('friendships')
    .delete()
    .eq('id', friendshipId);

  return error ? { ok: false, error: error.message } : { ok: true };
}

// =============================================================================
// Public & Private Arena Rooms
// =============================================================================

async function enrichRoomsWithMembers(
  rooms: any[],
  currentUserId: string
): Promise<ArenaRoom[]> {
  if (!supabase || rooms.length === 0) return [];
  const roomIds = rooms.map((r) => r.id);

  const { data: memberRows } = await supabase
    .from('room_members')
    .select('room_id, user_id')
    .in('room_id', roomIds);

  const countMap = new Map<string, number>();
  const memberSet = new Set<string>();

  for (const m of memberRows ?? []) {
    countMap.set(m.room_id, (countMap.get(m.room_id) ?? 0) + 1);
    if (m.user_id === currentUserId) {
      memberSet.add(m.room_id);
    }
  }

  return rooms.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description || '',
    category: r.category || 'DEEP WORK',
    difficulty: r.difficulty || 'Hard',
    durationMinutes: Number(r.duration_minutes ?? 45),
    defaultStake: Number(r.default_stake ?? 100),
    eloFloor: Number(r.elo_floor ?? 1000),
    maxSeats: Number(r.max_seats ?? 10),
    isPublic: Boolean(r.is_public),
    creatorId: r.creator_id,
    memberCount: countMap.get(r.id) ?? 0,
    isMember: memberSet.has(r.id),
    createdAt: r.created_at,
  }));
}

export async function fetchPublicRooms(
  searchQuery: string,
  currentUserId: string
): Promise<ArenaRoom[]> {
  if (!supabase) return [];

  const clean = sanitizePostgrestQuery(searchQuery);
  let req = supabase
    .from('rooms')
    .select('*')
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .limit(24);

  if (clean.length > 0) {
    req = req.or(`name.ilike.%${clean}%,code.ilike.%${clean}%,category.ilike.%${clean}%`);
  }

  const { data, error } = await req;
  if (error) {
    console.error('Failed fetching public rooms:', error);
    return [];
  }

  return enrichRoomsWithMembers(data ?? [], currentUserId);
}

export async function fetchMyRooms(currentUserId: string): Promise<ArenaRoom[]> {
  if (!supabase || !isUuid(currentUserId)) return [];

  const { data: memberships } = await supabase
    .from('room_members')
    .select('room_id')
    .eq('user_id', currentUserId);

  const joinedIds = Array.from(new Set((memberships ?? []).map((m) => m.room_id)));
  if (joinedIds.length === 0) {
    const { data: created } = await supabase
      .from('rooms')
      .select('*')
      .eq('creator_id', currentUserId)
      .order('created_at', { ascending: false });
    return enrichRoomsWithMembers(created ?? [], currentUserId);
  }

  const { data: rooms, error } = await supabase
    .from('rooms')
    .select('*')
    .in('id', joinedIds)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed fetching joined rooms:', error);
    return [];
  }

  return enrichRoomsWithMembers(rooms ?? [], currentUserId);
}

export async function fetchRoomSeats(roomId: string): Promise<RoomSeat[]> {
  if (!supabase || !isUuid(roomId)) return [];

  const { data: members, error } = await supabase
    .from('room_members')
    .select('user_id, seat_number, active_challenge, stake_amount, status')
    .eq('room_id', roomId)
    .order('seat_number', { ascending: true });

  if (error || !members || members.length === 0) return [];

  const userIds = Array.from(new Set(members.map((m) => m.user_id)));
  const { data: profiles } = await supabase
    .from('user_profiles')
    .select('id, username, display_name, elo, honor, accuracy')
    .in('id', userIds);

  const profileMap = new Map<string, any>();
  for (const p of profiles ?? []) {
    profileMap.set(p.id, p);
  }

  return members.map((m) => {
    const p = profileMap.get(m.user_id);
    const username = p?.username || 'competitor';
    return {
      seatNumber: Number(m.seat_number),
      userId: m.user_id,
      handle: `@${username}`,
      name: p?.display_name || username,
      elo: Number(p?.elo ?? 1000),
      honor: Number(p?.honor ?? 100),
      accuracy: Number(p?.accuracy ?? 100),
      activeChallenge: m.active_challenge || 'Calibration Sprint',
      isOnlineMatch: true,
      status: (m.status as RoomSeat['status']) || 'Open Challenge',
    };
  });
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `GMB-${suffix}`;
}

export async function createRoomInDb(params: {
  creator: UserAccount;
  name: string;
  description: string;
  category: string;
  difficulty: 'Standard' | 'Hard' | 'Extreme' | 'Mythic';
  durationMinutes: number;
  defaultStake: number;
  eloFloor: number;
  maxSeats: number;
  isPublic: boolean;
  activeChallengeTitle: string;
}): Promise<{ room?: ArenaRoom; error?: string }> {
  if (!supabase || !isUuid(params.creator.id)) {
    return { error: 'Sign in with a verified account to persist rooms.' };
  }

  let roomRow: any = null;
  let lastError: string | undefined;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const code = generateRoomCode();
    const { data, error } = await supabase
      .from('rooms')
      .insert({
        code,
        name: params.name.trim(),
        description: params.description.trim(),
        category: params.category.trim().toUpperCase() || 'DEEP WORK',
        difficulty: params.difficulty,
        duration_minutes: Math.max(5, params.durationMinutes),
        default_stake: Math.max(0, params.defaultStake),
        elo_floor: Math.max(0, params.eloFloor),
        max_seats: Math.min(50, Math.max(2, params.maxSeats)),
        is_public: params.isPublic,
        creator_id: params.creator.id,
      })
      .select('*')
      .single();

    if (!error && data) {
      roomRow = data;
      break;
    }
    lastError = error?.message;
    if (error?.code !== '23505') break;
  }

  if (!roomRow) {
    return { error: lastError || 'Could not create room.' };
  }

  const { error: memberErr } = await supabase.from('room_members').insert({
    room_id: roomRow.id,
    user_id: params.creator.id,
    role: 'host',
    seat_number: 1,
    active_challenge: params.activeChallengeTitle || roomRow.name,
    stake_amount: roomRow.default_stake,
    status: 'Open Challenge',
  });

  if (memberErr) {
    console.error('Failed adding creator to room_members:', memberErr);
  }

  return {
    room: {
      id: roomRow.id,
      code: roomRow.code,
      name: roomRow.name,
      description: roomRow.description || '',
      category: roomRow.category,
      difficulty: roomRow.difficulty,
      durationMinutes: Number(roomRow.duration_minutes),
      defaultStake: Number(roomRow.default_stake),
      eloFloor: Number(roomRow.elo_floor),
      maxSeats: Number(roomRow.max_seats),
      isPublic: Boolean(roomRow.is_public),
      creatorId: roomRow.creator_id,
      memberCount: 1,
      isMember: true,
      createdAt: roomRow.created_at,
    },
  };
}

export async function joinPublicRoomInDb(
  room: ArenaRoom,
  user: UserAccount,
  activeChallengeTitle: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !isUuid(user.id)) {
    return { ok: false, error: 'Sign in with a verified account to join rooms.' };
  }

  if (user.elo < room.eloFloor) {
    return { ok: false, error: `Requires ${room.eloFloor}+ ELO to enter this room.` };
  }

  const { data: existing } = await supabase
    .from('room_members')
    .select('id')
    .eq('room_id', room.id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (existing) return { ok: true };

  const { data: seats } = await supabase
    .from('room_members')
    .select('seat_number')
    .eq('room_id', room.id);

  const count = seats?.length ?? 0;
  if (count >= room.maxSeats) {
    return { ok: false, error: 'Room is at full seat capacity.' };
  }

  const maxSeat = (seats ?? []).reduce(
    (max, s) => Math.max(max, Number(s.seat_number ?? 0)),
    0
  );

  const { error } = await supabase.from('room_members').insert({
    room_id: room.id,
    user_id: user.id,
    role: 'member',
    seat_number: maxSeat + 1,
    active_challenge: activeChallengeTitle || room.name,
    stake_amount: room.defaultStake,
    status: 'Open Challenge',
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function joinPrivateRoomByCodeInDb(
  code: string,
  activeChallengeTitle: string
): Promise<{ roomId?: string; error?: string }> {
  if (!supabase) {
    return { error: 'Supabase not configured.' };
  }

  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) {
    return { error: 'Enter a valid room invite code.' };
  }

  const { data, error } = await supabase.rpc('join_room_by_code', {
    p_code: cleanCode,
    p_challenge: activeChallengeTitle,
  });

  if (error) {
    return { error: error.message };
  }
  return { roomId: data as string };
}

export async function leaveRoomInDb(
  roomId: string,
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !isUuid(roomId) || !isUuid(userId)) return { ok: false };

  const { error } = await supabase
    .from('room_members')
    .delete()
    .eq('room_id', roomId)
    .eq('user_id', userId);

  return error ? { ok: false, error: error.message } : { ok: true };
}
