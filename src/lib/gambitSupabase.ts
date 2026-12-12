import type { User } from '@supabase/supabase-js';
import { deriveTierLabel, normalizeUsername } from '../data/initialData';
import { detectDefaultCurrencyCode, normalizeCurrencyCode } from './currency';
import { normalizeVerdictLabel } from './difficulty';
import {
  ArenaRoom,
  AuditEntry,
  BlueprintItem,
  Challenge,
  ChessVerdict,
  CurrencyCode,
  DifficultyTier,
  FriendshipRecord,
  MatchMode,
  ProofMediaType,
  PublicProfileSummary,
  RoomSeat,
  RunRecord,
  UserAccount,
} from '../types';
import { supabase } from './supabase';

export interface HydratedUserBundle {
  account: UserAccount;
  activeChallenge: Challenge | null;
  activeRunId: string | null;
  runHistory: RunRecord[];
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

export interface UploadedProofResult {
  url: string;
  mediaType: ProofMediaType;
  fileName: string;
  mimeType: string;
  fileSize: number;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function resolveProofMediaType(mimeType?: string, fileName?: string): ProofMediaType {
  const mime = (mimeType || '').toLowerCase();
  const ext = (fileName?.split('.').pop() || '').toLowerCase();
  if (
    mime.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'heic', 'heif', 'gif'].includes(ext)
  ) {
    return 'image';
  }
  if (
    mime.startsWith('video/') ||
    ['mp4', 'webm', 'mov', 'm4v', 'mkv'].includes(ext)
  ) {
    return 'video';
  }
  return 'file';
}

export function isSafeMediaUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    lower.startsWith('blob:')
  ) {
    return true;
  }
  if (lower.startsWith('data:text/html') || lower.startsWith('data:image/svg+xml')) {
    return false;
  }
  return (
    lower.startsWith('data:image/') ||
    lower.startsWith('data:video/') ||
    lower.startsWith('data:application/pdf') ||
    lower.startsWith('data:application/zip') ||
    lower.startsWith('data:application/octet-stream') ||
    lower.startsWith('data:application/msword') ||
    lower.startsWith('data:application/vnd.') ||
    lower.startsWith('data:text/plain') ||
    lower.startsWith('data:text/csv') ||
    lower.startsWith('data:text/markdown')
  );
}

export async function uploadProofMediaFile(
  userId: string,
  file: File
): Promise<UploadedProofResult | null> {
  if (!file || file.size <= 0) return null;

  const mediaType = resolveProofMediaType(file.type, file.name);
  const safeName = file.name || `proof-${Date.now()}`;
  const mimeType = file.type || (mediaType === 'image' ? 'image/jpeg' : mediaType === 'video' ? 'video/webm' : 'application/octet-stream');

  // Attempt Supabase Storage ('proofs' bucket) first when authenticated
  if (supabase && isUuid(userId)) {
    try {
      const fallbackExt = mediaType === 'video' ? 'webm' : mediaType === 'image' ? 'jpg' : 'bin';
      const ext = (safeName.split('.').pop() || fallbackExt)
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 10) || fallbackExt;
      const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('proofs')
        .upload(path, file, { upsert: false, contentType: mimeType });

      if (!uploadError) {
        const { data: pubData } = supabase.storage.from('proofs').getPublicUrl(path);
        if (pubData?.publicUrl && isSafeMediaUrl(pubData.publicUrl)) {
          return {
            url: pubData.publicUrl,
            mediaType,
            fileName: safeName,
            mimeType,
            fileSize: file.size,
          };
        }
        const { data: signedData } = await supabase.storage
          .from('proofs')
          .createSignedUrl(path, 60 * 60 * 24 * 365);
        if (signedData?.signedUrl && isSafeMediaUrl(signedData.signedUrl)) {
          return {
            url: signedData.signedUrl,
            mediaType,
            fileName: safeName,
            mimeType,
            fileSize: file.size,
          };
        }
      }
    } catch {
      // Storage bucket may not exist yet — fall back cleanly to Data URL / Object URL
    }
  }

  // Fallback 1: base64 Data URL for files <= 2.5 MB
  if (file.size <= 2.5 * 1024 * 1024) {
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('File read error'));
        reader.readAsDataURL(file);
      });
      if (isSafeMediaUrl(dataUrl)) {
        return {
          url: dataUrl,
          mediaType,
          fileName: safeName,
          mimeType,
          fileSize: file.size,
        };
      }
    } catch {
      // Fall through to object URL
    }
  }

  // Fallback 2: local session blob URL
  const blobUrl = URL.createObjectURL(file);
  return {
    url: blobUrl,
    mediaType,
    fileName: safeName,
    mimeType,
    fileSize: file.size,
  };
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

    const detectedCurrency = detectDefaultCurrencyCode();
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
      preferred_currency: detectedCurrency,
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
          currency: detectedCurrency,
        },
        { onConflict: 'user_id' }
      );
  }

  const { data: vault } = await supabase
    .from('savings_vault')
    .select('available_balance, locked_stake, currency')
    .eq('user_id', authUser.id)
    .maybeSingle();

  const resolvedLevel = Number(profile?.level ?? 1);
  const resolvedElo = Number(profile?.elo ?? 1000);
  const resolvedWallet = Number(
    profile?.wallet_balance ?? vault?.available_balance ?? 0
  );
  const resolvedRoomCredits = Number(profile?.room_credits ?? 0);
  const resolvedCurrency = normalizeCurrencyCode(
    profile?.preferred_currency || vault?.currency
  );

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
    currency: resolvedCurrency,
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

  const { data: runsRows } = await supabase
    .from('runs')
    .select('*')
    .eq('user_id', authUser.id)
    .order('created_at', { ascending: false })
    .limit(120);

  const runs = runsRows ?? [];
  const latestActiveRun = runs.find((r) => r.status === 'active') ?? null;

  const activeChallenge: Challenge | null = latestActiveRun
    ? {
        id: latestActiveRun.id,
        title: latestActiveRun.title,
        taskDescription: latestActiveRun.task_description || '',
        category: latestActiveRun.category || 'DEEP WORK',
        ratingTier: `${resolvedElo} · ${latestActiveRun.difficulty || 'Standard'}`,
        difficulty: latestActiveRun.difficulty || 'Standard',
        evaluatedHardnessScore: Number(latestActiveRun.evaluated_hardness_score ?? 0) || undefined,
        levelBadge: `Level ${account.level} · ${account.exp} EXP`,
        matchMode: latestActiveRun.match_mode === 'online' ? 'online' : 'personal',
        targetSeconds: Number(latestActiveRun.target_seconds ?? 1500),
        extendedSeconds: Number(latestActiveRun.extended_seconds ?? 0),
        elapsedSeconds: Number(latestActiveRun.elapsed_seconds ?? 0),
        ghostPacePercent: 75,
        stakeAmount:
          latestActiveRun.match_mode === 'online'
            ? 0
            : Number(latestActiveRun.stake_amount ?? 0),
        stakeLocked:
          latestActiveRun.match_mode === 'online'
            ? false
            : Boolean(latestActiveRun.stake_locked),
        isRunning: false,
        forfeited: false,
        checkpointsCount: Number(latestActiveRun.checkpoints_count ?? 0),
        proofMediaUrl: isSafeMediaUrl(latestActiveRun.proof_media_url)
          ? latestActiveRun.proof_media_url
          : undefined,
        proofMediaType:
          latestActiveRun.proof_media_type === 'video' ||
          latestActiveRun.proof_media_type === 'image' ||
          latestActiveRun.proof_media_type === 'file'
            ? latestActiveRun.proof_media_type
            : undefined,
        proofFileName: latestActiveRun.proof_file_name || undefined,
        proofMimeType: latestActiveRun.proof_mime_type || undefined,
        proofFileSize: latestActiveRun.proof_file_size ? Number(latestActiveRun.proof_file_size) : undefined,
        proofTimestampUtc: latestActiveRun.timestamp_utc || undefined,
        baselineSeconds: latestActiveRun.baseline_seconds ? Number(latestActiveRun.baseline_seconds) : undefined,
        roomId: latestActiveRun.room_id ?? null,
      }
    : null;

  const runHistory: RunRecord[] = runs
    .filter((r) => r.status === 'completed' || r.status === 'forfeited' || r.status === 'active')
    .map((r) => ({
      id: r.id,
      title: r.title,
      taskDescription: r.task_description || '',
      category: r.category || 'DEEP WORK',
      difficulty: r.difficulty || 'Standard',
      evaluatedHardnessScore: Number(r.evaluated_hardness_score ?? 0) || undefined,
      matchMode: r.match_mode === 'online' ? 'online' : 'personal',
      targetSeconds: Number(r.target_seconds ?? 1500),
      extendedSeconds: Number(r.extended_seconds ?? 0),
      elapsedSeconds: Number(r.elapsed_seconds ?? 0),
      baselineSeconds: Number(r.baseline_seconds ?? 0),
      checkpointsCount: Number(r.checkpoints_count ?? 0),
      status: r.status,
      eloDelta: Number(r.elo_delta ?? 0),
      honorDelta: Number(r.honor_delta ?? 0),
      amountDelta: Number(r.amount_delta ?? 0),
      verdict: normalizeVerdictLabel(r.verdict),
      verdictBreakdown: r.verdict_breakdown || '',
      verificationNotes: r.verification_notes || '',
      verificationRepoUrl: r.verification_repo_url || '',
      verificationQuizScore: Number(r.verification_quiz_score ?? 0),
      verificationPassed: Boolean(r.verification_passed),
      forfeitReason: r.forfeit_reason || '',
      forfeitAdvice: r.forfeit_advice || '',
      retryReminderActive: Boolean(r.retry_reminder_active),
      proofMediaUrl: isSafeMediaUrl(r.proof_media_url) ? r.proof_media_url : '',
      proofMediaType:
        r.proof_media_type === 'video' ||
        r.proof_media_type === 'image' ||
        r.proof_media_type === 'file'
          ? r.proof_media_type
          : '',
      proofFileName: r.proof_file_name || '',
      proofMimeType: r.proof_mime_type || '',
      proofFileSize: Number(r.proof_file_size ?? 0),
      createdAt: r.created_at,
    }));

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
      matchMode: r.match_mode === 'online' ? 'online' : 'personal',
      verdict: normalizeVerdictLabel(r.verdict),
      verdictBreakdown: r.verdict_breakdown || '',
      forfeitReason: r.forfeit_reason || '',
      forfeitAdvice: r.forfeit_advice || '',
      retryReminderActive: Boolean(r.retry_reminder_active),
      proofMediaUrl: isSafeMediaUrl(r.proof_media_url) ? r.proof_media_url : '',
      proofMediaType:
        r.proof_media_type === 'video' ||
        r.proof_media_type === 'image' ||
        r.proof_media_type === 'file'
          ? r.proof_media_type
          : '',
      proofFileName: r.proof_file_name || '',
      proofMimeType: r.proof_mime_type || '',
      proofFileSize: Number(r.proof_file_size ?? 0),
    }));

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
    difficulty: (row.difficulty as DifficultyTier) || 'Standard',
    durationMinutes: Number(row.duration_minutes ?? 45),
    defaultStake: Number(row.default_stake ?? 0),
    trackType: row.track_type || 'Track 1 Checkpoint & Sling Proof',
    completionRate: row.completion_rate || '100%',
    description: row.description || '',
    isCustom: true,
  }));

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
    runHistory,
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
    currency?: CurrencyCode;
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
  if (patch.currency !== undefined) profileUpdate.preferred_currency = patch.currency;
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

  if (
    patch.walletBalance !== undefined ||
    patch.lockedStake !== undefined ||
    patch.currency !== undefined
  ) {
    const vaultPayload: Record<string, unknown> = {
      user_id: userId,
      updated_at: new Date().toISOString(),
    };
    if (patch.walletBalance !== undefined) vaultPayload.available_balance = patch.walletBalance;
    if (patch.lockedStake !== undefined) vaultPayload.locked_stake = patch.lockedStake;
    if (patch.currency !== undefined) vaultPayload.currency = patch.currency;
    await supabase.from('savings_vault').upsert(vaultPayload, { onConflict: 'user_id' });
  }

  return { ok: true };
}

export async function insertRunInDb(
  userId: string,
  params: {
    title: string;
    taskDescription?: string;
    category: string;
    difficulty: string;
    evaluatedHardnessScore?: number;
    matchMode?: MatchMode;
    targetSeconds: number;
    extendedSeconds?: number;
    elapsedSeconds: number;
    baselineSeconds?: number;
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
    proofMediaUrl?: string;
    proofMediaType?: ProofMediaType | '';
    proofFileName?: string;
    proofMimeType?: string;
    proofFileSize?: number;
    verdict?: ChessVerdict | '';
    verdictBreakdown?: string;
    verificationNotes?: string;
    verificationRepoUrl?: string;
    verificationQuizScore?: number;
    verificationPassed?: boolean;
    forfeitReason?: string;
    forfeitAdvice?: string;
    retryReminderActive?: boolean;
  }
): Promise<string | null> {
  if (!supabase || !isUuid(userId)) return null;

  const safeUrl = isSafeMediaUrl(params.proofMediaUrl) ? params.proofMediaUrl : '';

  const { data, error } = await supabase
    .from('runs')
    .insert({
      user_id: userId,
      blueprint_id: isUuid(params.blueprintId) ? params.blueprintId : null,
      room_id: isUuid(params.roomId) ? params.roomId : null,
      title: params.title,
      task_description: params.taskDescription ?? '',
      category: params.category,
      difficulty: params.difficulty,
      evaluated_hardness_score: Math.max(0, Math.round(params.evaluatedHardnessScore ?? 0)),
      match_mode: params.matchMode === 'online' ? 'online' : 'personal',
      target_seconds: Math.max(1, params.targetSeconds),
      extended_seconds: Math.max(0, Math.round(params.extendedSeconds ?? 0)),
      elapsed_seconds: Math.max(0, params.elapsedSeconds),
      baseline_seconds: Math.max(0, Math.round(params.baselineSeconds ?? 0)),
      stake_amount: params.matchMode === 'online' ? 0 : Math.max(0, params.stakeAmount),
      stake_locked: params.matchMode === 'online' ? false : params.stakeLocked,
      checkpoints_count: Math.max(0, params.checkpointsCount),
      status: params.status,
      event_type: params.eventType,
      summary: params.summary,
      amount_delta: params.amountDelta,
      elo_delta: params.eloDelta,
      honor_delta: params.honorDelta,
      tx_hash: params.txHash,
      timestamp_utc: params.timestampUtc,
      proof_media_url: safeUrl,
      proof_media_type: params.proofMediaType ?? '',
      proof_file_name: params.proofFileName ?? '',
      proof_mime_type: params.proofMimeType ?? '',
      proof_file_size: Math.max(0, Math.round(params.proofFileSize ?? 0)),
      verdict: params.verdict ?? '',
      verdict_breakdown: params.verdictBreakdown ?? '',
      verification_notes: params.verificationNotes ?? '',
      verification_repo_url: params.verificationRepoUrl ?? '',
      verification_quiz_score: Math.max(0, Math.round(params.verificationQuizScore ?? 0)),
      verification_passed: Boolean(params.verificationPassed),
      forfeit_reason: params.forfeitReason ?? '',
      forfeit_advice: params.forfeitAdvice ?? '',
      retry_reminder_active: Boolean(params.retryReminderActive),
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
    taskDescription?: string;
    difficulty?: string;
    evaluatedHardnessScore?: number;
    targetSeconds?: number;
    extendedSeconds?: number;
    elapsedSeconds?: number;
    baselineSeconds?: number;
    stakeAmount?: number;
    stakeLocked?: boolean;
    checkpointsCount?: number;
    status?: 'active' | 'completed' | 'forfeited' | 'audit';
    eventType?: AuditEntry['type'];
    summary?: string;
    amountDelta?: number;
    eloDelta?: number;
    honorDelta?: number;
    proofMediaUrl?: string;
    proofMediaType?: ProofMediaType | '';
    proofFileName?: string;
    proofMimeType?: string;
    proofFileSize?: number;
    verdict?: ChessVerdict | '';
    verdictBreakdown?: string;
    verificationNotes?: string;
    verificationRepoUrl?: string;
    verificationQuizScore?: number;
    verificationPassed?: boolean;
    forfeitReason?: string;
    forfeitAdvice?: string;
    retryReminderActive?: boolean;
  }
): Promise<void> {
  if (!supabase || !isUuid(runId) || !isUuid(userId)) return;

  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.taskDescription !== undefined) updatePayload.task_description = patch.taskDescription;
  if (patch.difficulty !== undefined) updatePayload.difficulty = patch.difficulty;
  if (patch.evaluatedHardnessScore !== undefined) {
    updatePayload.evaluated_hardness_score = Math.max(0, Math.round(patch.evaluatedHardnessScore));
  }
  if (patch.targetSeconds !== undefined) updatePayload.target_seconds = Math.max(1, patch.targetSeconds);
  if (patch.extendedSeconds !== undefined) {
    updatePayload.extended_seconds = Math.max(0, Math.round(patch.extendedSeconds));
  }
  if (patch.elapsedSeconds !== undefined) updatePayload.elapsed_seconds = Math.max(0, patch.elapsedSeconds);
  if (patch.baselineSeconds !== undefined) {
    updatePayload.baseline_seconds = Math.max(0, Math.round(patch.baselineSeconds));
  }
  if (patch.stakeAmount !== undefined) updatePayload.stake_amount = Math.max(0, patch.stakeAmount);
  if (patch.stakeLocked !== undefined) updatePayload.stake_locked = patch.stakeLocked;
  if (patch.checkpointsCount !== undefined) updatePayload.checkpoints_count = Math.max(0, patch.checkpointsCount);
  if (patch.status !== undefined) updatePayload.status = patch.status;
  if (patch.eventType !== undefined) updatePayload.event_type = patch.eventType;
  if (patch.summary !== undefined) updatePayload.summary = patch.summary;
  if (patch.amountDelta !== undefined) updatePayload.amount_delta = patch.amountDelta;
  if (patch.eloDelta !== undefined) updatePayload.elo_delta = patch.eloDelta;
  if (patch.honorDelta !== undefined) updatePayload.honor_delta = patch.honorDelta;
  if (patch.proofMediaUrl !== undefined) {
    updatePayload.proof_media_url = isSafeMediaUrl(patch.proofMediaUrl)
      ? patch.proofMediaUrl
      : '';
  }
  if (patch.proofMediaType !== undefined) updatePayload.proof_media_type = patch.proofMediaType;
  if (patch.proofFileName !== undefined) updatePayload.proof_file_name = patch.proofFileName;
  if (patch.proofMimeType !== undefined) updatePayload.proof_mime_type = patch.proofMimeType;
  if (patch.proofFileSize !== undefined) {
    updatePayload.proof_file_size = Math.max(0, Math.round(patch.proofFileSize));
  }
  if (patch.verdict !== undefined) updatePayload.verdict = patch.verdict;
  if (patch.verdictBreakdown !== undefined) updatePayload.verdict_breakdown = patch.verdictBreakdown;
  if (patch.verificationNotes !== undefined) updatePayload.verification_notes = patch.verificationNotes;
  if (patch.verificationRepoUrl !== undefined) {
    updatePayload.verification_repo_url = patch.verificationRepoUrl;
  }
  if (patch.verificationQuizScore !== undefined) {
    updatePayload.verification_quiz_score = Math.max(0, Math.round(patch.verificationQuizScore));
  }
  if (patch.verificationPassed !== undefined) {
    updatePayload.verification_passed = patch.verificationPassed;
  }
  if (patch.forfeitReason !== undefined) updatePayload.forfeit_reason = patch.forfeitReason;
  if (patch.forfeitAdvice !== undefined) updatePayload.forfeit_advice = patch.forfeitAdvice;
  if (patch.retryReminderActive !== undefined) {
    updatePayload.retry_reminder_active = patch.retryReminderActive;
  }

  const { error } = await supabase
    .from('runs')
    .update(updatePayload)
    .eq('id', runId)
    .eq('user_id', userId);

  if (error) {
    console.error('Failed updating run:', error);
  }
}

export async function deleteRunInDb(
  runId: string,
  userId: string
): Promise<boolean> {
  if (!supabase || !isUuid(runId) || !isUuid(userId)) return false;

  const { error } = await supabase
    .from('runs')
    .delete()
    .eq('id', runId)
    .eq('user_id', userId);

  if (error) {
    console.error('Failed deleting run:', error);
    return false;
  }
  return true;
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
      default_stake: 0,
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
    defaultStake: Number(data.default_stake ?? 0),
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
// Public & Private Arena Rooms (Synced Timers + Unanimous Pause + Ranked Standings)
// =============================================================================

function mapRoomRow(
  r: any,
  memberCount: number,
  isMember: boolean
): ArenaRoom {
  const durationMinutes = Number(r.duration_minutes ?? 45);
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description || '',
    category: r.category || 'DEEP WORK',
    difficulty: (r.difficulty as DifficultyTier) || 'Hard',
    durationMinutes,
    defaultStake: 0,
    eloFloor: Number(r.elo_floor ?? 1000),
    maxSeats: Number(r.max_seats ?? 10),
    isPublic: Boolean(r.is_public),
    creatorId: r.creator_id,
    memberCount,
    isMember,
    timerStartedAt: r.timer_started_at ?? null,
    timerAccumulatedSeconds: Number(r.timer_accumulated_seconds ?? 0),
    timerRunning: Boolean(r.timer_running),
    timerTargetSeconds: Number(r.timer_target_seconds ?? Math.max(300, durationMinutes * 60)),
    createdAt: r.created_at,
  };
}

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

  return rooms.map((r) => mapRoomRow(r, countMap.get(r.id) ?? 0, memberSet.has(r.id)));
}

export async function fetchRoomById(
  roomId: string,
  currentUserId: string
): Promise<ArenaRoom | null> {
  if (!supabase || !isUuid(roomId)) return null;
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('id', roomId)
    .maybeSingle();

  if (error || !data) return null;
  const enriched = await enrichRoomsWithMembers([data], currentUserId);
  return enriched[0] ?? null;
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
    .select('user_id, role, seat_number, active_challenge, status, pause_voted')
    .eq('room_id', roomId);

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

  // Sort by Player Stats: ELO DESC, then Honor DESC, then Accuracy DESC
  const mapped: RoomSeat[] = members
    .map((m) => {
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
        pauseVoted: Boolean(m.pause_voted),
        role: (m.role === 'host' ? 'host' : 'member') as 'host' | 'member',
        activeChallenge: m.active_challenge || 'Calibration Sprint',
        status: (m.status as RoomSeat['status']) || 'Open Challenge',
      };
    })
    .sort((a, b) => {
      if (b.elo !== a.elo) return b.elo - a.elo;
      if (b.honor !== a.honor) return b.honor - a.honor;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return a.seatNumber - b.seatNumber;
    })
    .map((seat, idx) => ({
      ...seat,
      rank: idx + 1,
    }));

  return mapped;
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
  difficulty: DifficultyTier;
  durationMinutes: number;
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
  const safeMinutes = Math.max(5, params.durationMinutes);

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
        duration_minutes: safeMinutes,
        default_stake: 0,
        elo_floor: Math.max(0, params.eloFloor),
        max_seats: Math.min(50, Math.max(2, params.maxSeats)),
        is_public: params.isPublic,
        creator_id: params.creator.id,
        timer_started_at: null,
        timer_accumulated_seconds: 0,
        timer_running: false,
        timer_target_seconds: safeMinutes * 60,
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
    stake_amount: 0,
    status: 'Open Challenge',
    pause_voted: false,
  });

  if (memberErr) {
    console.error('Failed adding creator to room_members:', memberErr);
  }

  return {
    room: mapRoomRow(roomRow, 1, true),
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
    stake_amount: 0,
    status: 'Open Challenge',
    pause_voted: false,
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

export async function startOrResumeRoomTimerInDb(
  roomId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !isUuid(roomId)) return { ok: false, error: 'Invalid room.' };

  const { error } = await supabase.rpc('start_or_resume_room_timer', {
    p_room_id: roomId,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function voteRoomPauseInDb(
  roomId: string,
  vote: boolean
): Promise<{
  ok: boolean;
  paused?: boolean;
  yesVotes?: number;
  totalMembers?: number;
  timerRunning?: boolean;
  error?: string;
}> {
  if (!supabase || !isUuid(roomId)) return { ok: false, error: 'Invalid room.' };

  const { data, error } = await supabase.rpc('vote_room_pause', {
    p_room_id: roomId,
    p_vote: vote,
  });
  if (error) return { ok: false, error: error.message };
  const payload = (data || {}) as Record<string, unknown>;
  return {
    ok: true,
    paused: Boolean(payload.paused),
    yesVotes: Number(payload.yes_votes ?? 0),
    totalMembers: Number(payload.total_members ?? 0),
    timerRunning: Boolean(payload.timer_running),
  };
}

export async function extendRoomTimerInDb(
  roomId: string,
  extraSeconds: number
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !isUuid(roomId)) return { ok: false, error: 'Invalid room.' };

  const { error } = await supabase.rpc('extend_room_timer', {
    p_room_id: roomId,
    p_extra_seconds: extraSeconds,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function resetRoomTimerInDb(
  roomId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !isUuid(roomId)) return { ok: false, error: 'Invalid room.' };

  const { error } = await supabase.rpc('reset_room_timer', {
    p_room_id: roomId,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export function subscribeToRoom(
  roomId: string,
  onRoomChange: () => void
): () => void {
  const client = supabase;
  if (!client || !isUuid(roomId)) return () => {};

  const channel = client
    .channel(`room-sync-${roomId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
      onRoomChange
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'room_members', filter: `room_id=eq.${roomId}` },
      onRoomChange
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export async function fetchTopicBaselineFromDb(category: string): Promise<{
  communityCount: number;
  communityAvgSeconds: number | null;
}> {
  if (!supabase) return { communityCount: 0, communityAvgSeconds: null };
  const clean = category.trim().toUpperCase();
  if (!clean) return { communityCount: 0, communityAvgSeconds: null };

  try {
    const { data, error } = await supabase.rpc('get_topic_baseline', {
      p_category: clean,
    });
    if (error || !data) {
      return { communityCount: 0, communityAvgSeconds: null };
    }
    const row = data as Record<string, unknown>;
    const count = Number(row.sample_count ?? 0);
    const avg = Number(row.avg_seconds ?? 0);
    return {
      communityCount: Number.isFinite(count) ? Math.max(0, count) : 0,
      communityAvgSeconds: count > 0 && Number.isFinite(avg) && avg > 0 ? avg : null,
    };
  } catch {
    return { communityCount: 0, communityAvgSeconds: null };
  }
}
