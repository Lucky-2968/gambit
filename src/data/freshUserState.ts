import {
  AuditEntry,
  BlueprintItem,
  Challenge,
  FeedItem,
  ReviewSubmission,
  RoomInvite,
  RoomSeat,
} from '../types';

/**
 * Clean, neutral challenge blueprints available to every new account (no hardcoded demo personas).
 */
export const STARTER_BLUEPRINTS: BlueprintItem[] = [
  {
    id: 'bp-deep-focus',
    title: 'Deep Focus Architecture Sprint',
    category: 'FOCUS & EXECUTION',
    eloRequirement: 1000,
    difficulty: 'Standard',
    durationMinutes: 45,
    defaultStake: 0,
    trackType: 'Track 1 Live Camera Proof (EXIF + UTC)',
    completionRate: '74%',
    description:
      'Complete a 45-minute uninterrupted build or study block with start and completion checkpoint verification.',
  },
  {
    id: 'bp-systems-build',
    title: 'Distributed Consensus Engine',
    category: 'TECH & ENGINEERING',
    eloRequirement: 1400,
    difficulty: 'Hard',
    durationMinutes: 60,
    defaultStake: 250,
    trackType: 'Track 1 Live Camera Proof (EXIF + UTC)',
    completionRate: '64%',
    description:
      'Implement Raft leader election, term monotonicity, and log replication with deterministic fault injection.',
  },
  {
    id: 'bp-low-latency',
    title: 'Zero-Allocation Ring Buffer',
    category: 'LOW-LATENCY CORE',
    eloRequirement: 1650,
    difficulty: 'Extreme',
    durationMinutes: 50,
    defaultStake: 350,
    trackType: 'Track 1 Live Camera Proof (EXIF + UTC)',
    completionRate: '58%',
    description:
      'Build a lock-free SPSC ring buffer with cache-line padding and verified acquire/release memory barriers.',
  },
  {
    id: 'bp-mythic-endurance',
    title: '24h Milestone Defense Sprint',
    category: 'SYSTEMS ARCHITECTURE',
    eloRequirement: 1900,
    difficulty: 'Mythic',
    durationMinutes: 90,
    defaultStake: 500,
    trackType: 'Track 1 Live Camera Proof (EXIF + UTC)',
    completionRate: '46%',
    description:
      'High-accountability ranked run requiring consecutive verified checkpoints and zero missed intervals.',
  },
];

/**
 * Creates a completely fresh, clean starting Arena challenge for any authenticated or guest account.
 * Zero pre-elapsed time, zero fake stakes, zero hardcoded personas.
 */
export function createFreshChallenge(level = 1, elo = 1000): Challenge {
  return {
    id: `chal-starter-${Date.now()}`,
    title: 'First Calibration Sprint',
    category: 'TRACK 1 • FOCUS RUN',
    ratingTier: `${elo} ELO • Placement`,
    difficulty: 'Standard',
    levelBadge: `Level ${level} • Track 1 Ready`,
    targetSeconds: 2700, // 45:00
    elapsedSeconds: 0,
    ghostPacePercent: 0,
    stakeAmount: 100,
    stakeLocked: false,
    isRunning: false,
    forfeited: false,
    checkpointsCount: 0,
    matchMode: 'personal',
  };
}

export function createFreshFeed(): FeedItem[] {
  return [
    {
      id: 'feed-welcome-calibration',
      kind: 'recalibration',
      icon: 'tune',
      title: 'Placement Calibration Open',
      description:
        'Complete your first Track 1 timed run with a verified checkpoint to begin earning Elo, Rank Points, and EXP.',
      mobileDescription: 'Complete 1st run to calibrate Elo.',
      tabletDescription: 'Start your 1st verified sprint to calibrate Elo.',
      idleLabel: 'Acknowledge',
      mobileIdleLabel: 'Ack',
      settledLabel: 'Noted',
      tabletSettledLabel: 'Noted',
      status: 'idle',
    },
  ];
}

export function createFreshRoomSeats(): RoomSeat[] {
  return [];
}

export function createFreshReviews(): ReviewSubmission[] {
  return [];
}

export function createFreshAudit(): AuditEntry[] {
  return [];
}

export function createFreshInvites(): RoomInvite[] {
  return [];
}
