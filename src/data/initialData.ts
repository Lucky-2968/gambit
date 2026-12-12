import { detectDefaultCurrencyCode } from '../lib/currency';
import {
  AuditEntry,
  BlueprintItem,
  Challenge,
  FeedItem,
  ReviewSubmission,
  RoomInvite,
  RoomSeat,
  UserAccount,
} from '../types';

export function deriveTierLabel(elo: number, level: number): string {
  if (elo >= 2100) return `Mythic Division · Level ${level}`;
  if (elo >= 1600) return `Contender Division · Level ${level}`;
  return `Initiate Division · Level ${level}`;
}

export function normalizeUsername(rawName: string, fallbackSeed = 'player'): string {
  const cleaned = rawName
    .toLowerCase()
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (cleaned.length >= 3) return cleaned.slice(0, 24);
  const suffix = Math.floor(100 + Math.random() * 900);
  return `${fallbackSeed}_${suffix}`;
}

export function createFreshAccount(params: {
  displayName: string;
  username?: string;
  email: string;
  mode: UserAccount['mode'];
}): UserAccount {
  const cleanDisplay = params.displayName.trim() || 'Competitor';
  const cleanUser = normalizeUsername(
    params.username || cleanDisplay,
    params.mode === 'guest' ? 'guest' : 'member'
  );
  return {
    id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    displayName: cleanDisplay,
    username: cleanUser,
    email: params.email.trim(),
    currency: detectDefaultCurrencyCode(),
    mode: params.mode,
    level: 1,
    exp: 0,
    elo: 1000,
    rp: 0,
    honor: 100,
    accuracy: 100,
    walletBalance: 0,
    tierLabel: deriveTierLabel(1000, 1),
  };
}

export function createFreshChallenge(account: UserAccount): Challenge {
  return {
    id: `chal-fresh-${Date.now()}`,
    title: 'First Focus Sprint',
    category: 'DEEP WORK',
    ratingTier: `${account.elo} · Personal`,
    difficulty: 'Standard',
    levelBadge: `Level ${account.level} · ${account.exp} EXP`,
    matchMode: 'personal',
    targetSeconds: 1500, // 25:00 starter sprint
    elapsedSeconds: 0,
    ghostPacePercent: 0,
    stakeAmount: 100,
    stakeLocked: false,
    isRunning: false,
    forfeited: false,
    checkpointsCount: 0,
  };
}

export const INITIAL_BLUEPRINTS: BlueprintItem[] = [
  {
    id: 'bp-01',
    title: 'Deep Focus Architecture Block',
    category: 'TECH & ENGINEERING',
    eloRequirement: 1000,
    difficulty: 'Standard',
    durationMinutes: 45,
    defaultStake: 0,
    trackType: 'Track 1 Checkpoint & Sling Proof',
    completionRate: '74%',
    description:
      'Uninterrupted 45-minute build or study sprint with two timestamped progress checkpoints.',
  },
  {
    id: 'bp-02',
    title: 'Distributed Consensus Lab',
    category: 'SYSTEMS ARCHITECTURE',
    eloRequirement: 1400,
    difficulty: 'Hard',
    durationMinutes: 60,
    defaultStake: 0,
    trackType: 'Track 1 Checkpoint & Sling Proof',
    completionRate: '61%',
    description:
      'Implement leader election and log replication invariants verified under partition replay.',
  },
  {
    id: 'bp-03',
    title: 'Zero-Allocation Ring Buffer',
    category: 'LOW-LATENCY CORE',
    eloRequirement: 1850,
    difficulty: 'Extreme',
    durationMinutes: 50,
    defaultStake: 0,
    trackType: 'Track 1 Checkpoint & Sling Proof',
    completionRate: '53%',
    description:
      'Lock-free SPSC ring buffer with cache-line padding and verified acquire/release barriers.',
  },
  {
    id: 'bp-04',
    title: 'Deterministic Order Matching Core',
    category: 'FINTECH SYSTEMS',
    eloRequirement: 2000,
    difficulty: 'Mythic',
    durationMinutes: 60,
    defaultStake: 0,
    trackType: 'Track 1 Checkpoint & Sling Proof',
    completionRate: '44%',
    description:
      'Price-time priority matching engine benchmarked with deterministic event replay.',
  },
];

export const INITIAL_FEED: FeedItem[] = [];

export const INITIAL_ROOM_SEATS: RoomSeat[] = [];

export const INITIAL_REVIEWS: ReviewSubmission[] = [];

export const INITIAL_AUDIT: AuditEntry[] = [];

export const SAMPLE_ROOM_INVITES: RoomInvite[] = [
  {
    id: 'inv-sys-01',
    ticketNo: 'PASS-4102-A1',
    roomName: 'Track 2 · Private Accountability Room',
    challengeTitle: 'Deep Focus Architecture Block',
    category: 'TECH & ENGINEERING',
    hostHandle: '@nora_chen',
    hostName: 'Nora Chen',
    seatLabel: 'SEAT 02/08',
    eloFloor: 1000,
    durationMinutes: 45,
    difficulty: 'Hard',
    expiresLabel: 'Expires in 2h 15m',
    accentTone: 'amber',
    status: 'pending',
  },
  {
    id: 'inv-algo-02',
    ticketNo: 'PASS-4102-B4',
    roomName: 'Private Elo Chamber',
    challengeTitle: 'Distributed Consensus Lab',
    category: 'SYSTEMS ARCHITECTURE',
    hostHandle: '@dev_kapoor',
    hostName: 'Dev Kapoor',
    seatLabel: 'SEAT 04/08',
    eloFloor: 1200,
    durationMinutes: 60,
    difficulty: 'Extreme',
    expiresLabel: 'Expires in 5h 00m',
    accentTone: 'terracotta',
    status: 'pending',
  },
];
