export type ThemeMode = 'dark' | 'light';
export type GlassStyle = 'liquid' | 'ice' | 'matte';
export type AppRoute = 'home' | 'login' | 'register' | 'dashboard';

export type NavTab = 'Dashboard' | 'Arena' | 'Blueprints' | 'Rooms' | 'Review' | 'Audit' | 'Notifications' | 'Profile';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'JPY';

export interface UserAccount {
  id: string;
  displayName: string;
  username: string;
  email: string;
  bio?: string;
  currency?: CurrencyCode;
  mode: 'registered' | 'signed_in' | 'google' | 'guest';
  level: number;
  exp: number;
  elo: number;
  rp: number;
  honor: number;
  accuracy: number;
  walletBalance: number;
  roomCredits?: number;
  tierLabel: string;
}

export interface PublicProfileSummary {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  level: number;
  elo: number;
  honor: number;
  accuracy: number;
}

export interface FriendshipRecord {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
  friend: PublicProfileSummary;
}

export type MatchMode = 'personal' | 'online';

export type DifficultyTier = 'Standard' | 'Hard' | 'Extreme' | 'Mythic';

export type ChessVerdict =
  | 'Mythical'
  | 'Brilliant'
  | 'Great'
  | 'Good'
  | 'Nice'
  | 'Inaccurate'
  | 'Blunder';

export interface TopicBaselineStats {
  category: string;
  communityCount: number;
  communityAvgSeconds: number | null;
  commonBaselineSeconds: number;
  blendedBaselineSeconds: number;
  sourceLabel: string;
}

export interface ArenaRoom {
  id: string;
  code: string;
  name: string;
  description: string;
  category: string;
  difficulty: DifficultyTier;
  durationMinutes: number;
  defaultStake?: number;
  eloFloor: number;
  maxSeats: number;
  isPublic: boolean;
  creatorId: string;
  memberCount: number;
  isMember: boolean;
  timerStartedAt: string | null;
  timerAccumulatedSeconds: number;
  timerRunning: boolean;
  timerTargetSeconds: number;
  createdAt: string;
}

export type ProofMediaType = 'image' | 'video' | 'file';

export interface Challenge {
  id: string;
  title: string;
  taskDescription?: string;
  category: string;
  ratingTier: string;
  difficulty: string;
  evaluatedHardnessScore?: number;
  hardnessReason?: string;
  levelBadge: string;
  matchMode: MatchMode;
  targetSeconds: number;
  extendedSeconds?: number;
  elapsedSeconds: number;
  ghostPacePercent: number;
  stakeAmount: number;
  stakeLocked: boolean;
  isRunning: boolean;
  forfeited: boolean;
  checkpointsCount: number;
  proofMediaUrl?: string;
  proofMediaType?: ProofMediaType;
  proofFileName?: string;
  proofMimeType?: string;
  proofFileSize?: number;
  proofTimestampUtc?: string;
  baselineSeconds?: number;
  roomId?: string | null;
}

export interface RunRecord {
  id: string;
  title: string;
  taskDescription?: string;
  category: string;
  difficulty: string;
  evaluatedHardnessScore?: number;
  matchMode: MatchMode;
  targetSeconds: number;
  extendedSeconds?: number;
  elapsedSeconds: number;
  baselineSeconds?: number;
  checkpointsCount: number;
  status: 'active' | 'completed' | 'forfeited' | 'audit';
  eloDelta: number;
  honorDelta: number;
  amountDelta: number;
  verdict?: ChessVerdict | '';
  verdictBreakdown?: string;
  verificationNotes?: string;
  verificationRepoUrl?: string;
  verificationQuizScore?: number;
  verificationPassed?: boolean;
  forfeitReason?: string;
  forfeitAdvice?: string;
  retryReminderActive?: boolean;
  proofMediaUrl?: string;
  proofMediaType?: ProofMediaType | '';
  proofFileName?: string;
  proofMimeType?: string;
  proofFileSize?: number;
  createdAt: string;
}

export interface FeedItem {
  id: string;
  kind: 'recalibration' | 'challenge';
  icon: 'tune' | 'swords' | 'verified';
  title: string;
  description: string;
  mobileDescription: string;
  tabletDescription: string;
  idleLabel: string;
  mobileIdleLabel: string;
  settledLabel: string;
  tabletSettledLabel?: string;
  status: 'idle' | 'armed' | 'settled';
  proofMediaUrl?: string;
  proofMediaType?: ProofMediaType;
  proofFileName?: string;
  proofTimestampUtc?: string;
}

export interface BlueprintItem {
  id: string;
  title: string;
  category: string;
  eloRequirement: number;
  difficulty: DifficultyTier;
  durationMinutes: number;
  defaultStake: number;
  trackType: string;
  completionRate: string;
  description: string;
  isCustom?: boolean;
}

export interface RoomSeat {
  seatNumber: number;
  rank?: number;
  userId?: string;
  handle: string;
  name: string;
  elo: number;
  honor: number;
  accuracy: number;
  pauseVoted: boolean;
  role?: 'host' | 'member';
  activeChallenge: string;
  stake?: number;
  status: 'Active Sprint' | 'Checkpoint Due' | 'Open Challenge';
}

export interface ReviewSubmission {
  id: string;
  competitorHandle: string;
  challengeTitle: string;
  exifHash: string;
  utcTimestamp: string;
  checkpointNumber: number;
  note: string;
  stakeAmount?: number;
  status: 'pending' | 'verified' | 'flagged';
}

export interface AuditEntry {
  id: string;
  timestampUtc: string;
  type:
    | 'Escrow Lock'
    | 'Checkpoint Proof'
    | 'Sling Proof'
    | 'Feed Action'
    | 'Forfeit'
    | 'Challenge Start'
    | 'Completed Run'
    | 'Room Invite';
  summary: string;
  amountDelta: number;
  eloDelta: number;
  honorDelta: number;
  txHash: string;
  matchMode?: MatchMode;
  verdict?: ChessVerdict | '';
  verdictBreakdown?: string;
  forfeitReason?: string;
  forfeitAdvice?: string;
  retryReminderActive?: boolean;
  proofMediaUrl?: string;
  proofMediaType?: ProofMediaType | '';
  proofFileName?: string;
  proofMimeType?: string;
  proofFileSize?: number;
}

export interface RoomInvite {
  id: string;
  ticketNo: string;
  roomName: string;
  challengeTitle: string;
  category: string;
  hostHandle: string;
  hostName: string;
  seatLabel: string;
  eloFloor: number;
  stakeAmount?: number;
  durationMinutes: number;
  difficulty: 'Hard' | 'Extreme' | 'Mythic';
  expiresLabel: string;
  accentTone: 'amber' | 'terracotta' | 'emerald';
  status: 'pending' | 'accepted' | 'dismissed';
}
