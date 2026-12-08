export type ThemeMode = 'dark' | 'light';
export type GlassStyle = 'liquid' | 'ice' | 'matte';
export type AppRoute = 'home' | 'login' | 'register' | 'dashboard';

export type NavTab = 'Dashboard' | 'Arena' | 'Blueprints' | 'Rooms' | 'Review' | 'Audit' | 'Notifications' | 'Profile';

export interface UserAccount {
  id: string;
  displayName: string;
  username: string;
  email: string;
  bio?: string;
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

export interface ArenaRoom {
  id: string;
  code: string;
  name: string;
  description: string;
  category: string;
  difficulty: 'Standard' | 'Hard' | 'Extreme' | 'Mythic';
  durationMinutes: number;
  defaultStake: number;
  eloFloor: number;
  maxSeats: number;
  isPublic: boolean;
  creatorId: string;
  memberCount: number;
  isMember: boolean;
  createdAt: string;
}

export interface Challenge {
  id: string;
  title: string;
  category: string;
  ratingTier: string;
  difficulty: string;
  levelBadge: string;
  targetSeconds: number;
  elapsedSeconds: number;
  ghostPacePercent: number;
  stakeAmount: number;
  stakeLocked: boolean;
  isRunning: boolean;
  forfeited: boolean;
  checkpointsCount: number;
  // New fields for Items 2-6
  matchMode: 'personal' | 'online';
  verdict?: 'Brilliant' | 'Great' | 'Solid' | 'Inaccuracy' | 'Mistake' | 'Blunder';
  verdictBreakdown?: string;
  proofMediaUrl?: string;
  proofMediaType?: 'image' | 'video';
  forfeitReason?: string;
  forfeitAdvice?: string;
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
}

export interface BlueprintItem {
  id: string;
  title: string;
  category: string;
  eloRequirement: number;
  difficulty: 'Standard' | 'Hard' | 'Extreme' | 'Mythic';
  durationMinutes: number;
  defaultStake: number;
  trackType: string;
  completionRate: string;
  description: string;
  isCustom?: boolean;
}

export interface RoomSeat {
  seatNumber: number;
  userId?: string;
  handle: string;
  name: string;
  elo: number;
  honor: number;
  accuracy: number;
  activeChallenge: string;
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
  stakeAmount: number;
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
  // New fields for Items 5-6
  proofMediaUrl?: string;
  proofMediaType?: 'image' | 'video';
  verdict?: string;
  verdictBreakdown?: string;
  forfeitReason?: string;
  forfeitAdvice?: string;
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
  stakeAmount: number;
  durationMinutes: number;
  difficulty: 'Hard' | 'Extreme' | 'Mythic';
  expiresLabel: string;
  accentTone: 'amber' | 'terracotta' | 'emerald';
  status: 'pending' | 'accepted' | 'dismissed';
}
