import React, { useEffect, useMemo, useState } from 'react';
import { formatCurrency, getCurrencyMeta } from '../lib/currency';
import {
  calculateDifficultyAndElo,
  formatDurationShort,
  TOPIC_CATEGORIES,
} from '../lib/difficulty';
import { formatFileSize, isSafeMediaUrl } from '../lib/gambitSupabase';
import {
  ArenaRoom,
  AuditEntry,
  BlueprintItem,
  CurrencyCode,
  DifficultyTier,
  ReviewSubmission,
  RoomSeat,
  RunRecord,
  UserAccount,
} from '../types';
import StatusMark, { StatusMarkState } from './reactbits/StatusMark';
import { SketchIcon } from './SketchIcon';

interface BlueprintsViewProps {
  blueprints: BlueprintItem[];
  activeTitle: string;
  onLaunchBlueprint: (bp: BlueprintItem) => void;
  onOpenNewChallenge: () => void;
}

export const BlueprintsView: React.FC<BlueprintsViewProps> = ({
  blueprints,
  activeTitle,
  onLaunchBlueprint,
  onOpenNewChallenge,
}) => {
  const [filter, setFilter] = useState<'All' | 'Standard' | 'Hard' | 'Extreme' | 'Mythic'>('All');

  const filtered = blueprints.filter((bp) =>
    filter === 'All' ? true : bp.difficulty === filter
  );

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Verified Sprint Specifications • Flexible Checkpoint &amp; Sling Proof
          </span>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Challenge Blueprints
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <div className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            {(
              [
                { id: 'All', icon: 'apps' },
                { id: 'Standard', icon: 'schedule' },
                { id: 'Hard', icon: 'bolt' },
                { id: 'Extreme', icon: 'local_fire_department' },
                { id: 'Mythic', icon: 'diamond' },
              ] as const
            ).map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() => setFilter(tier.id)}
                aria-label={`Filter ${tier.id} blueprints`}
                title={tier.id}
                className={`w-9 h-8 sm:w-auto sm:h-auto sm:px-gutter-md sm:py-1 rounded-full inline-flex items-center justify-center gap-1.5 font-label text-label-md whitespace-nowrap transition-colors cursor-pointer ${
                  filter === tier.id
                    ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <SketchIcon name={tier.icon} className="text-[16px]" />
                <span className="hidden sm:inline">{tier.id}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenNewChallenge}
            aria-label="Create custom blueprint"
            title="Custom Blueprint"
            className="w-10 h-10 sm:w-auto sm:h-auto sm:px-gutter-lg sm:py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center gap-1.5 font-label text-label-md whitespace-nowrap hover:opacity-95 transition-opacity cursor-pointer"
          >
            <SketchIcon name="add" className="text-[20px] sm:text-[18px]" />
            <span className="hidden sm:inline">Custom Blueprint</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
        {filtered.map((bp) => {
          const isActive = bp.title === activeTitle;
          const dyn = calculateDifficultyAndElo(bp.category, bp.durationMinutes, {
            taskDescription: bp.description,
          });
          return (
            <article
              key={bp.id}
              className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm dark:shadow-none flex flex-col justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-mono text-mono-sm text-burnished-amber tabular-nums">
                    {bp.eloRequirement} ELO Floor • {dyn.difficulty} ({dyn.evaluatedHardnessScore}/100)
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {bp.durationMinutes}m • +{dyn.eloReward} ELO (Online)
                  </span>
                </div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {bp.title}
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {bp.description}
                </p>
              </div>

              <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-md">
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {bp.category} • {bp.completionRate} clear rate
                </span>
                <button
                  type="button"
                  onClick={() => onLaunchBlueprint(bp)}
                  aria-label={isActive ? 'Active in Arena' : 'Launch in Arena'}
                  title={isActive ? 'Active in Arena' : 'Launch in Arena'}
                  className={`w-10 h-10 sm:w-auto sm:h-auto sm:px-gutter-md sm:py-gutter-xs rounded-full inline-flex items-center justify-center gap-1.5 font-label text-label-md whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                      : 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-95'
                  }`}
                >
                  <SketchIcon
                    name={isActive ? 'check_circle' : 'play_arrow'}
                    className="text-[18px]"
                  />
                  <span className="hidden sm:inline">
                    {isActive ? 'Active in Arena' : 'Launch in Arena'}
                  </span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

interface RoomsViewProps {
  currentUserId: string;
  currentUsername: string;
  userMode: UserAccount['mode'];
  userElo: number;
  seats: RoomSeat[];
  myRooms: ArenaRoom[];
  publicRooms: ArenaRoom[];
  activeRoomId: string | null;
  onSelectRoom: (roomId: string) => void;
  onCreateRoom: (payload: {
    name: string;
    description: string;
    category: string;
    difficulty: DifficultyTier;
    durationMinutes: number;
    eloFloor: number;
    maxSeats: number;
    isPublic: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSearchPublicRooms: (query: string) => Promise<void>;
  onJoinPublicRoom: (room: ArenaRoom) => Promise<void>;
  onJoinRoomByCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
  onLeaveRoom: (roomId: string) => Promise<void>;
  onStartOrResumeRoomTimer: (roomId: string) => Promise<void>;
  onVoteRoomPause: (roomId: string, vote: boolean) => Promise<void>;
  onExtendRoomTimer: (roomId: string, extraMinutes: number) => Promise<void>;
  onResetRoomTimer: (roomId: string) => Promise<void>;
}

export const RoomsView: React.FC<RoomsViewProps> = ({
  currentUserId,
  currentUsername,
  userMode,
  userElo,
  seats,
  myRooms,
  publicRooms,
  activeRoomId,
  onSelectRoom,
  onCreateRoom,
  onSearchPublicRooms,
  onJoinPublicRoom,
  onJoinRoomByCode,
  onLeaveRoom,
  onStartOrResumeRoomTimer,
  onVoteRoomPause,
  onExtendRoomTimer,
  onResetRoomTimer,
}) => {
  const [createOpen, setCreateOpen] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [roomDesc, setRoomDesc] = useState('');
  const [roomCategory, setRoomCategory] = useState('DEEP WORK');
  const [roomDuration, setRoomDuration] = useState(45);
  const [roomEloFloor, setRoomEloFloor] = useState(1000);
  const [roomMaxSeats, setRoomMaxSeats] = useState(10);
  const [roomIsPublic, setRoomIsPublic] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [publicSearch, setPublicSearch] = useState('');
  const [searchingPublic, setSearchingPublic] = useState(false);
  const [joiningRoomId, setJoiningRoomId] = useState<string | null>(null);

  const [inviteCode, setInviteCode] = useState('');
  const [joiningCode, setJoiningCode] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [timerBusy, setTimerBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const dynamicRoomCalc = useMemo(
    () =>
      calculateDifficultyAndElo(roomCategory, roomDuration, {
        taskDescription: roomDesc,
      }),
    [roomCategory, roomDesc, roomDuration]
  );

  const activeRoom = myRooms.find((r) => r.id === activeRoomId) ?? null;

  useEffect(() => {
    if (!activeRoom?.timerRunning) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeRoom?.timerRunning]);

  const syncedElapsedSeconds = useMemo(() => {
    if (!activeRoom) return 0;
    let total = activeRoom.timerAccumulatedSeconds;
    if (activeRoom.timerRunning && activeRoom.timerStartedAt) {
      const startedMs = Date.parse(activeRoom.timerStartedAt);
      if (!Number.isNaN(startedMs)) {
        total += Math.max(0, Math.floor((nowMs - startedMs) / 1000));
      }
    }
    return Math.min(activeRoom.timerTargetSeconds, total);
  }, [activeRoom, nowMs]);

  const rankedSeats = useMemo(
    () =>
      [...seats].sort((a, b) => {
        if (b.elo !== a.elo) return b.elo - a.elo;
        if (b.honor !== a.honor) return b.honor - a.honor;
        if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
        return a.seatNumber - b.seatNumber;
      }),
    [seats]
  );

  const mySeat = useMemo(
    () =>
      rankedSeats.find(
        (s) => s.userId === currentUserId || s.handle === `@${currentUsername}`
      ) ?? null,
    [currentUserId, currentUsername, rankedSeats]
  );

  const pauseYesCount = useMemo(
    () => rankedSeats.filter((s) => s.pauseVoted).length,
    [rankedSeats]
  );
  const remainingVotesToPause = Math.max(0, rankedSeats.length - pauseYesCount);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (roomName.trim().length < 3) {
      setCreateError('Room name must be at least 3 characters.');
      return;
    }
    setCreateError(null);
    setCreating(true);
    const res = await onCreateRoom({
      name: roomName.trim(),
      description: roomDesc.trim(),
      category: roomCategory.trim().toUpperCase() || 'DEEP WORK',
      difficulty: dynamicRoomCalc.difficulty,
      durationMinutes: roomDuration,
      eloFloor: roomEloFloor,
      maxSeats: roomMaxSeats,
      isPublic: roomIsPublic,
    });
    setCreating(false);
    if (!res.ok) {
      setCreateError(res.error || 'Failed to create room.');
      return;
    }
    setRoomName('');
    setRoomDesc('');
    setCreateOpen(false);
  };

  const handlePublicSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchingPublic(true);
    await onSearchPublicRooms(publicSearch);
    setSearchingPublic(false);
  };

  const handleJoinPublic = async (room: ArenaRoom) => {
    setJoiningRoomId(room.id);
    await onJoinPublicRoom(room);
    setJoiningRoomId(null);
  };

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setCodeError(null);
    setJoiningCode(true);
    const res = await onJoinRoomByCode(inviteCode);
    setJoiningCode(false);
    if (!res.ok) {
      setCodeError(res.error || 'Could not join room with that code.');
      return;
    }
    setInviteCode('');
  };

  const runTimerAction = async (fn: () => Promise<void>) => {
    setTimerBusy(true);
    await fn();
    setTimerBusy(false);
  };

  const roomProgressPct = activeRoom
    ? Math.min(
        100,
        Math.round((syncedElapsedSeconds / Math.max(1, activeRoom.timerTargetSeconds)) * 100)
      )
    : 0;

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Ranked ELO Cohorts • Shared Synced Timer &amp; Unanimous Pause • Zero Money
          </span>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Active Arena Rooms
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {activeRoom ? `${rankedSeats.length}/${activeRoom.maxSeats} Members` : `${myRooms.length} Joined`}
          </span>
          <button
            type="button"
            onClick={() => {
              setCreateError(null);
              setCreateOpen((v) => !v);
            }}
            className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center gap-1.5 font-label text-label-md whitespace-nowrap hover:opacity-95 transition-opacity cursor-pointer"
          >
            <SketchIcon name={createOpen ? 'close' : 'add'} className="text-[18px]" />
            <span>{createOpen ? 'Close Form' : 'Create Room'}</span>
          </button>
        </div>
      </section>

      {/* Create Room Panel */}
      {createOpen && (
        <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-burnished-amber/45 p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant dark:border-dark-outline-variant pb-3.5">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Create Online Ranked Room
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Difficulty &amp; ELO reward scale automatically from topic weight and duration. Monetary stakes are disabled in Online Rooms.
              </p>
            </div>
            <div className="inline-flex p-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
              <button
                type="button"
                onClick={() => setRoomIsPublic(true)}
                className={`px-3.5 py-1 rounded-full font-label text-label-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  roomIsPublic
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                <SketchIcon name="public" className="text-[14px]" />
                <span>Public Room</span>
              </button>
              <button
                type="button"
                onClick={() => setRoomIsPublic(false)}
                className={`px-3.5 py-1 rounded-full font-label text-label-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  !roomIsPublic
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                <SketchIcon name="lock" className="text-[14px]" />
                <span>Private Room</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleCreateSubmit} className="flex flex-col gap-gutter-md">
            {createError && (
              <div
                role="alert"
                className="rounded-lg border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-body-sm text-terracotta dark:text-dark-secondary"
              >
                {createError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  Room Name
                </span>
                <input
                  type="text"
                  required
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Midnight Systems Guild"
                  className="h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3 text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                />
              </label>

              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  Topic / Category
                </span>
                <input
                  type="text"
                  value={roomCategory}
                  onChange={(e) => setRoomCategory(e.target.value)}
                  placeholder="TECH & ENGINEERING"
                  className="h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3 text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {TOPIC_CATEGORIES.slice(0, 6).map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => setRoomCategory(t.label)}
                  className={`px-3 py-1.5 rounded-full font-mono text-[10px] border cursor-pointer ${
                    roomCategory.trim().toUpperCase() === t.label
                      ? 'border-burnished-amber bg-burnished-amber/15 text-burnished-amber'
                      : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                Cohort Rules / Description
              </span>
              <input
                type="text"
                value={roomDesc}
                onChange={(e) => setRoomDesc(e.target.value)}
                placeholder="45m synced focus block with unanimous pause rule."
                className="h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3 text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  Duration (minutes)
                </span>
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={roomDuration}
                  onChange={(e) => setRoomDuration(Math.max(5, Number(e.target.value) || 45))}
                  className="h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3 font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  ELO Floor
                </span>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={roomEloFloor}
                  onChange={(e) => setRoomEloFloor(Math.max(0, Number(e.target.value) || 0))}
                  className="h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3 font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  Max Members
                </span>
                <input
                  type="number"
                  min={2}
                  max={50}
                  value={roomMaxSeats}
                  onChange={(e) => setRoomMaxSeats(Math.min(50, Math.max(2, Number(e.target.value) || 10)))}
                  className="h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3 font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                />
              </label>
            </div>

            <div className="rounded-lg bg-burnished-amber/10 border border-burnished-amber/30 px-4 py-3 flex flex-col gap-1 font-mono text-mono-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-burnished-amber font-semibold">
                  Evaluated Hardness: {dynamicRoomCalc.difficulty} ({dynamicRoomCalc.evaluatedHardnessScore}/100)
                </span>
                <span className="text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  +{dynamicRoomCalc.eloReward} / -{dynamicRoomCalc.eloPenalty} ELO • Ranked Only
                </span>
              </div>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {dynamicRoomCalc.hardnessExplanation}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {roomIsPublic
                  ? 'Visible in Public Rooms search for everyone'
                  : 'Hidden from search — share generated GMB-XXXX code to invite'}
              </span>
              <button
                type="submit"
                disabled={creating || userMode === 'guest'}
                className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60"
              >
                <SketchIcon name="group_add" className="text-[17px]" />
                <span>{creating ? 'Creating...' : 'Create & Enter Room'}</span>
              </button>
            </div>
          </form>
        </article>
      )}

      {/* Search Current Public Rooms + Join Private Code */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
        <article className="lg:col-span-8 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md md:p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Public Rooms Directory
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Search live ranked public cohorts by room name, topic, or room code.
              </p>
            </div>
            <span className="font-mono text-mono-sm text-burnished-amber dark:text-dark-primary tabular-nums">
              {publicRooms.length} Public
            </span>
          </div>

          <form onSubmit={handlePublicSearchSubmit} className="flex flex-col sm:flex-row gap-gutter-sm">
            <div className="relative flex-1 min-w-0">
              <SketchIcon
                name="search"
                className="text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="text"
                value={publicSearch}
                onChange={(e) => setPublicSearch(e.target.value)}
                placeholder="Search public rooms by name or GMB-XXXX code..."
                className="w-full h-10 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant pl-10 pr-4 text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 dark:placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-burnished-amber"
              />
            </div>
            <button
              type="submit"
              disabled={searchingPublic}
              className="h-10 px-gutter-lg rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:border-burnished-amber/70 transition-colors whitespace-nowrap cursor-pointer"
            >
              <SketchIcon name="search" className="text-[16px]" />
              <span>{searchingPublic ? 'Searching...' : 'Search'}</span>
            </button>
          </form>

          {publicRooms.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-3">
              No public rooms match your search yet. Create the first public room above to open a live cohort.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              {publicRooms.map((room) => {
                const full = room.memberCount >= room.maxSeats;
                const lockedByElo = userElo < room.eloFloor;
                const dyn = calculateDifficultyAndElo(room.category, room.durationMinutes);
                return (
                  <div
                    key={room.id}
                    className="rounded-lg bg-light-surface-container-low/80 dark:bg-dark-surface-container/80 border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm"
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] px-2.5 py-1 rounded-full bg-burnished-amber/12 text-burnished-amber dark:text-dark-primary">
                          {room.code}
                        </span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {room.memberCount}/{room.maxSeats} members
                        </span>
                      </div>
                      <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate mt-1">
                        {room.name}
                      </h3>
                      <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {room.category} • {dyn.difficulty} • {room.durationMinutes}m • +{dyn.eloReward} ELO
                      </p>
                      {room.description && (
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                          {room.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Floor: {room.eloFloor} ELO
                      </span>

                      {room.isMember ? (
                        <button
                          type="button"
                          onClick={() => onSelectRoom(room.id)}
                          className={`px-3 py-1 rounded-full font-label text-label-sm cursor-pointer ${
                            activeRoomId === room.id
                              ? 'bg-success/15 text-success border border-success/30'
                              : 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                          }`}
                        >
                          {activeRoomId === room.id ? 'Viewing Room' : 'Joined · Open'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={full || lockedByElo || joiningRoomId === room.id || userMode === 'guest'}
                          onClick={() => handleJoinPublic(room)}
                          className="px-3.5 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm inline-flex items-center gap-1 hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
                        >
                          <SketchIcon name="login" className="text-[14px]" />
                          <span>
                            {joiningRoomId === room.id
                              ? 'Joining...'
                              : full
                                ? 'Full'
                                : lockedByElo
                                  ? `Need ${room.eloFloor}`
                                  : 'Join Room'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        {/* Private Room Invite Code Card */}
        <article className="lg:col-span-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md md:p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Private Invite Code
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Enter a private room&apos;s access code to join its synced timer &amp; standings.
            </p>
          </div>

          <form onSubmit={handleCodeSubmit} className="flex flex-col gap-gutter-sm">
            {codeError && (
              <div
                role="alert"
                className="rounded-lg border border-terracotta/40 bg-terracotta/10 px-4 py-3 text-body-sm text-terracotta dark:text-dark-secondary"
              >
                {codeError}
              </div>
            )}
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="GMB-4821"
              className="h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3 font-mono text-mono-md uppercase tracking-wider text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
            />
            <button
              type="submit"
              disabled={joiningCode || userMode === 'guest'}
              className="h-10 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60"
            >
              <SketchIcon name="lock" className="text-[16px]" />
              <span>{joiningCode ? 'Joining...' : 'Join with Code'}</span>
            </button>
          </form>

          {myRooms.length > 0 && (
            <div className="pt-3.5 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2.5">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Your Rooms ({myRooms.length})
              </span>
              <div className="flex flex-col gap-2">
                {myRooms.map((r) => (
                  <div
                    key={r.id}
                    className={`rounded-lg border px-3.5 py-2.5 flex items-center justify-between gap-2.5 ${
                      r.id === activeRoomId
                        ? 'border-burnished-amber bg-burnished-amber/10'
                        : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/70 dark:bg-dark-surface-container/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectRoom(r.id)}
                      className="min-w-0 text-left flex-1 cursor-pointer"
                    >
                      <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                        {r.name}
                      </p>
                      <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {r.code} • {r.isPublic ? 'Public' : 'Private'} • {r.memberCount}/{r.maxSeats}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onLeaveRoom(r.id)}
                      aria-label={`Leave ${r.name}`}
                      title="Leave room"
                      className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-terracotta text-label-sm font-label shrink-0 cursor-pointer"
                    >
                      Leave
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </article>
      </div>

      {/* Active Room: Synchronized Shared Timer + Unanimous Pause Consensus + Ranked Standings */}
      <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-sm dark:shadow-none overflow-hidden">
        {activeRoom && (
          <div className="p-gutter-lg border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-md bg-light-surface-container-low/60 dark:bg-dark-surface-container/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-burnished-amber dark:text-dark-primary">
                  {activeRoom.isPublic ? 'Public Cohort' : 'Private Room'} • Code {activeRoom.code} • Ranked by Player Stats
                </span>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {activeRoom.name} — Live Synced Room &amp; Standings
                </h2>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {rankedSeats.length}/{activeRoom.maxSeats} Active
              </span>
            </div>

            {/* Synchronized Room Timer & Unanimous Pause Panel */}
            <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      activeRoom.timerRunning ? 'bg-success animate-pulse' : 'bg-burnished-amber'
                    }`}
                  />
                  <div>
                    <div className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Synchronized Room Timer ({activeRoom.timerRunning ? 'Running Across Cohort' : 'Paused'})
                    </div>
                    <div className="font-mono text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {formatDurationShort(syncedElapsedSeconds)}{' '}
                      <span className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        / {formatDurationShort(activeRoom.timerTargetSeconds)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!activeRoom.timerRunning ? (
                    <button
                      type="button"
                      disabled={timerBusy || !activeRoom.isMember}
                      onClick={() => runTimerAction(() => onStartOrResumeRoomTimer(activeRoom.id))}
                      className="px-4 py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer disabled:opacity-50"
                    >
                      <SketchIcon name="play_arrow" className="text-[16px]" />
                      <span>{syncedElapsedSeconds > 0 ? 'Resume Shared Timer' : 'Start Shared Timer'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={timerBusy || !activeRoom.isMember}
                      onClick={() =>
                        runTimerAction(() => onVoteRoomPause(activeRoom.id, !mySeat?.pauseVoted))
                      }
                      className={`px-4 py-2 rounded-full font-label text-label-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                        mySeat?.pauseVoted
                          ? 'bg-burnished-amber/20 text-burnished-amber border border-burnished-amber/40'
                          : 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                      }`}
                    >
                      <SketchIcon name="pause" className="text-[16px]" />
                      <span>
                        {mySeat?.pauseVoted
                          ? `Pause Vote Cast (${pauseYesCount}/${rankedSeats.length})`
                          : `Vote to Pause (${pauseYesCount}/${rankedSeats.length})`}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={timerBusy || !activeRoom.isMember}
                    onClick={() => runTimerAction(() => onExtendRoomTimer(activeRoom.id, 5))}
                    className="px-3 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] text-light-on-surface dark:text-dark-on-surface hover:border-burnished-amber cursor-pointer disabled:opacity-50"
                  >
                    +5m
                  </button>

                  <button
                    type="button"
                    disabled={timerBusy || !activeRoom.isMember}
                    onClick={() => runTimerAction(() => onResetRoomTimer(activeRoom.id))}
                    className="px-3 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-terracotta cursor-pointer disabled:opacity-50"
                  >
                    Reset
                  </button>
                </div>
              </div>

              <div className="h-1.5 w-full rounded-full bg-light-surface-container dark:bg-dark-surface-container-high overflow-hidden">
                <div
                  className="h-full rounded-full bg-burnished-amber transition-all duration-500"
                  style={{ width: `${roomProgressPct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="font-body text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {activeRoom.timerRunning
                    ? remainingVotesToPause === 0
                      ? 'Unanimous agreement reached — pausing shared timer...'
                      : `Unanimous Pause Rule: needs ${remainingVotesToPause} more vote${
                          remainingVotesToPause === 1 ? '' : 's'
                        } (${pauseYesCount}/${rankedSeats.length} agreed).`
                    : 'Shared timer is paused. Any member can start or resume the block.'}
                </span>
                <span className="font-mono text-[11px] text-burnished-amber tabular-nums">
                  {roomProgressPct}% complete
                </span>
              </div>
            </div>
          </div>
        )}

        {rankedSeats.length === 0 ? (
          <div className="p-gutter-xl text-center flex flex-col items-center gap-2">
            <SketchIcon
              name="groups"
              className="text-headline-lg text-light-on-surface-variant dark:text-dark-on-surface-variant"
            />
            <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              No active room cohorts selected
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
              Create a room, join a public cohort above, or enter a private room invite code to enter live standings.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
                  <th className="py-3 px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Standing
                  </th>
                  <th className="py-3 px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Competitor
                  </th>
                  <th className="py-3 px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Active Challenge
                  </th>
                  <th className="py-3 px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase text-right">
                    ELO • Honor • Accuracy
                  </th>
                  <th className="py-3 px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase text-right">
                    Pause Consensus
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {rankedSeats.map((seat, idx) => {
                  const isSelf =
                    seat.userId === currentUserId || seat.handle === `@${currentUsername}`;
                  const rank = seat.rank ?? idx + 1;
                  return (
                    <tr
                      key={`${seat.userId || seat.seatNumber}-${seat.handle}`}
                      className="hover:bg-light-surface-container-low/70 dark:hover:bg-dark-surface-container/60 transition-colors"
                    >
                      <td className="py-gutter-md px-gutter-md font-mono text-mono-md text-burnished-amber tabular-nums whitespace-nowrap font-semibold">
                        #{rank}
                      </td>
                      <td className="py-gutter-md px-gutter-md">
                        <div className="flex items-center gap-2">
                          <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                            {seat.name}
                          </span>
                          {isSelf && (
                            <span className="px-2 py-0.5 rounded-full bg-success/15 text-success font-mono text-[10px]">
                              You
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {seat.handle} • {seat.role === 'host' ? 'Host' : 'Member'}
                        </div>
                      </td>
                      <td className="py-gutter-md px-gutter-md font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                        {seat.activeChallenge}
                      </td>
                      <td className="py-gutter-md px-gutter-md font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums text-right whitespace-nowrap">
                        {seat.elo} ELO • {seat.honor} Honor • {seat.accuracy}%
                      </td>
                      <td className="py-gutter-md px-gutter-md text-right whitespace-nowrap">
                        {seat.pauseVoted ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-burnished-amber/15 text-burnished-amber font-mono text-[11px]">
                            <SketchIcon name="pause" className="text-[13px]" />
                            <span>Voted Pause</span>
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Active
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  );
};

interface ReviewViewProps {
  reviews: ReviewSubmission[];
  onVerify: (id: string) => void;
  onFlag: (id: string) => void;
}

export const ReviewView: React.FC<ReviewViewProps> = ({ reviews, onVerify, onFlag }) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'verified'>('all');

  const visible = reviews.filter((r) =>
    statusFilter === 'all' ? true : r.status === statusFilter
  );

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Checkpoint &amp; Sling Proof Peer Verification Queue
          </span>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Peer Verification Review
          </h1>
        </div>

        <div className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
          {(
            [
              { id: 'all', icon: 'apps', label: 'All' },
              { id: 'pending', icon: 'hourglass_top', label: 'Pending' },
              { id: 'verified', icon: 'verified', label: 'Verified' },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              aria-label={`Show ${st.label} proofs`}
              title={st.label}
              className={`w-9 h-8 sm:w-auto sm:h-auto sm:px-gutter-md sm:py-1 rounded-full inline-flex items-center justify-center gap-1.5 font-label text-label-md capitalize whitespace-nowrap transition-colors cursor-pointer ${
                statusFilter === st.id
                  ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <SketchIcon name={st.icon} className="text-[16px]" />
              <span className="hidden sm:inline">{st.id}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="flex flex-col gap-gutter-md">
        {visible.length === 0 ? (
          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl text-center flex flex-col items-center gap-2">
            <SketchIcon
              name="fact_check"
              className="text-headline-lg text-light-on-surface-variant dark:text-dark-on-surface-variant"
            />
            <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Verification queue is clear
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
              Peer checkpoint submissions awaiting verification will appear here.
            </p>
          </article>
        ) : (
          visible.map((rev) => {
            const markStatus: StatusMarkState =
              rev.status === 'verified' ? 'done' : rev.status === 'flagged' ? 'failed' : 'pending';
            return (
              <article
                key={rev.id}
                className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm dark:shadow-none flex flex-col md:flex-row md:items-center justify-between gap-gutter-md"
              >
                <div className="flex items-start gap-gutter-sm">
                  <StatusMark
                    status={markStatus}
                    size={20}
                    strokeWidth={2.2}
                    color="#D97706"
                    doneColor="#15803D"
                    errorColor="#C25934"
                    strike={false}
                    className="mt-1 shrink-0"
                  />
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex flex-wrap items-center gap-gutter-sm font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      <span className="text-light-on-surface dark:text-dark-on-surface font-semibold">
                        {rev.competitorHandle}
                      </span>
                      <span>•</span>
                      <span>Checkpoint #{rev.checkpointNumber}</span>
                      <span>•</span>
                      <span>{rev.exifHash}</span>
                      <span>•</span>
                      <span>{rev.utcTimestamp}</span>
                    </div>
                    <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                      {rev.challengeTitle}
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {rev.note}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-gutter-sm shrink-0">
                  {rev.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onFlag(rev.id)}
                        aria-label="Flag Dispute"
                        title="Flag Dispute"
                        className="w-10 h-10 sm:w-auto sm:h-auto sm:px-gutter-md sm:py-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-terracotta inline-flex items-center justify-center gap-1.5 font-label text-label-md whitespace-nowrap hover:opacity-90 cursor-pointer"
                      >
                        <SketchIcon name="flag" className="text-[18px]" />
                        <span className="hidden sm:inline">Flag Dispute</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onVerify(rev.id)}
                        aria-label="Verify Proof"
                        title="Verify Proof"
                        className="w-10 h-10 sm:w-auto sm:h-auto sm:px-gutter-md sm:py-gutter-xs rounded-full bg-success text-on-success inline-flex items-center justify-center gap-1.5 font-label text-label-md whitespace-nowrap hover:opacity-95 cursor-pointer"
                      >
                        <SketchIcon name="check_circle" className="text-[18px]" />
                        <span className="hidden sm:inline">Verify Proof</span>
                      </button>
                    </>
                  ) : (
                    <span
                      className={`font-label text-label-md whitespace-nowrap ${
                        rev.status === 'verified' ? 'text-success' : 'text-terracotta'
                      }`}
                    >
                      {rev.status === 'verified' ? 'Verified & Settled' : 'Dispute Flagged'}
                    </span>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};

interface AuditViewProps {
  entries: AuditEntry[];
  runHistory: RunRecord[];
  walletBalance: number;
  escrowLocked: number;
  currency?: CurrencyCode;
  onAddVaultFunds: (amount: number) => void;
  onRetryRun: (run: RunRecord) => void;
  onDeleteForfeitRun: (runId: string) => void;
}

export const AuditView: React.FC<AuditViewProps> = ({
  entries,
  runHistory,
  walletBalance,
  escrowLocked,
  currency,
  onAddVaultFunds,
  onRetryRun,
  onDeleteForfeitRun,
}) => {
  const currencyMeta = useMemo(() => getCurrencyMeta(currency), [currency]);
  const forfeitedRuns = useMemo(
    () => runHistory.filter((r) => r.status === 'forfeited'),
    [runHistory]
  );
  const completedRuns = useMemo(
    () => runHistory.filter((r) => r.status === 'completed'),
    [runHistory]
  );

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Personal Savings Vault (Personal Matches Only) &amp; Run Verdicts / Forfeit Archive
          </span>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Vault &amp; Honor Audit
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md font-mono text-mono-md tabular-nums">
          <span className="text-light-on-surface dark:text-dark-on-surface">
            Personal Vault: {formatCurrency(walletBalance, currencyMeta.code)}
          </span>
          <span className="text-burnished-amber">
            Personal Locked: {formatCurrency(escrowLocked, currencyMeta.code)}
          </span>
          <button
            type="button"
            onClick={() => onAddVaultFunds(currencyMeta.quickDeposit)}
            aria-label={`Add ${formatCurrency(currencyMeta.quickDeposit, currencyMeta.code)} to Vault`}
            title={`Add ${formatCurrency(currencyMeta.quickDeposit, currencyMeta.code)} to Personal Vault`}
            className="w-10 h-10 sm:w-auto sm:h-auto sm:px-gutter-md sm:py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center gap-1.5 font-label text-label-sm hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
          >
            <SketchIcon name="add_card" className="text-[18px]" />
            <span className="hidden sm:inline">
              + Add {formatCurrency(currencyMeta.quickDeposit, currencyMeta.code)} to Vault
            </span>
          </button>
        </div>
      </section>

      {/* Forfeit Reflections & Retry Reminders */}
      {forfeitedRuns.length > 0 && (
        <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-terracotta/45 p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Saved Forfeits &amp; Retry Reminders
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Every forfeit preserves the exact elapsed time reached along with your reflection and recovery guidance.
              </p>
            </div>
            <span className="font-mono text-mono-sm text-terracotta tabular-nums">
              {forfeitedRuns.length} Saved
            </span>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {forfeitedRuns.map((run) => (
              <div
                key={run.id}
                className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-2.5"
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] px-2.5 py-1 rounded-full bg-terracotta/15 text-terracotta">
                      {run.matchMode === 'online' ? `Online • ${run.difficulty}` : 'Personal Match'}
                    </span>
                    <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      Time Reached: {formatDurationShort(run.elapsedSeconds)} /{' '}
                      {formatDurationShort(run.targetSeconds)}
                    </span>
                  </div>
                  <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    {run.title}
                  </h3>
                  {run.forfeitReason && (
                    <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      <span className="font-semibold">Reason:</span> {run.forfeitReason}
                    </p>
                  )}
                  {run.forfeitAdvice && (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <span className="font-semibold text-burnished-amber">Advice:</span>{' '}
                      {run.forfeitAdvice}
                    </p>
                  )}
                  {run.proofMediaUrl && isSafeMediaUrl(run.proofMediaUrl) && (
                    <div className="mt-1">
                      {run.proofMediaType === 'video' ? (
                        <video
                          src={run.proofMediaUrl}
                          controls
                          playsInline
                          className="w-full max-h-36 rounded-md object-cover bg-black"
                        />
                      ) : run.proofMediaType === 'file' ? (
                        <a
                          href={run.proofMediaUrl}
                          target="_blank"
                          rel="noreferrer"
                          download={run.proofFileName || undefined}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-mono text-[11px] text-burnished-amber hover:border-burnished-amber"
                        >
                          <SketchIcon name="description" className="text-[15px]" />
                          <span className="truncate max-w-[220px]">
                            {run.proofFileName || 'Attached proof file'}
                          </span>
                          {run.proofFileSize ? <span>({formatFileSize(run.proofFileSize)})</span> : null}
                        </a>
                      ) : (
                        <img
                          src={run.proofMediaUrl}
                          alt={run.proofFileName || `Proof for ${run.title}`}
                          className="w-full max-h-36 rounded-md object-cover"
                        />
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-burnished-amber">
                    {run.retryReminderActive ? 'Retry Reminder Active' : 'Logged'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onDeleteForfeitRun(run.id)}
                      aria-label={`Delete forfeit entry ${run.title}`}
                      className="px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-terracotta font-label text-label-sm inline-flex items-center gap-1 cursor-pointer"
                    >
                      <SketchIcon name="delete" className="text-[14px]" />
                      <span>Delete</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRetryRun(run)}
                      className="px-3.5 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm inline-flex items-center gap-1 cursor-pointer"
                    >
                      <SketchIcon name="restart_alt" className="text-[14px]" />
                      <span>Retry</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </article>
      )}

      {/* Completed Run Chess Verdicts */}
      {completedRuns.length > 0 && (
        <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Completed Runs &amp; Chess Verdicts
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Recorded with actual elapsed completion time and comparative verdict scoring.
              </p>
            </div>
            <span className="font-mono text-mono-sm text-success tabular-nums">
              {completedRuns.length} Completed
            </span>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {completedRuns.slice(0, 6).map((run) => (
              <div
                key={run.id}
                className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] px-3 py-1 rounded-full bg-burnished-amber/15 text-burnished-amber font-semibold">
                    {run.verdict || 'Good'}
                  </span>
                  <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Final {formatDurationShort(run.elapsedSeconds)} /{' '}
                    {formatDurationShort(run.targetSeconds)} •{' '}
                    {run.matchMode === 'online' ? `Online +${run.eloDelta} ELO` : 'Personal'}
                  </span>
                </div>
                <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  {run.title}
                </h3>
                {run.taskDescription && (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                    {run.taskDescription}
                  </p>
                )}
                {run.verdictBreakdown && (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {run.verdictBreakdown}
                  </p>
                )}
                {(run.verificationNotes || run.verificationRepoUrl) && (
                  <div className="rounded-md border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-lowest dark:bg-dark-surface-container-high px-3.5 py-2.5 flex flex-col gap-1.5">
                    {run.verificationNotes && (
                      <p className="font-body text-[12px] text-light-on-surface dark:text-dark-on-surface">
                        {run.verificationNotes}
                      </p>
                    )}
                    {run.verificationRepoUrl && isSafeMediaUrl(run.verificationRepoUrl) && (
                      <a
                        href={run.verificationRepoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-[11px] text-burnished-amber hover:underline truncate"
                      >
                        {run.verificationRepoUrl}
                      </a>
                    )}
                  </div>
                )}
                {run.proofMediaUrl && isSafeMediaUrl(run.proofMediaUrl) && (
                  <div className="mt-1">
                    {run.proofMediaType === 'video' ? (
                      <video
                        src={run.proofMediaUrl}
                        controls
                        playsInline
                        className="w-full max-h-40 rounded-md object-cover bg-black"
                      />
                    ) : run.proofMediaType === 'file' ? (
                      <a
                        href={run.proofMediaUrl}
                        target="_blank"
                        rel="noreferrer"
                        download={run.proofFileName || undefined}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-mono text-[11px] text-burnished-amber hover:border-burnished-amber"
                      >
                        <SketchIcon name="description" className="text-[16px]" />
                        <span className="truncate max-w-[240px]">
                          {run.proofFileName || 'Attached proof file'}
                        </span>
                        {run.proofFileSize ? <span>({formatFileSize(run.proofFileSize)})</span> : null}
                      </a>
                    ) : (
                      <img
                        src={run.proofMediaUrl}
                        alt={run.proofFileName || `Proof for ${run.title}`}
                        className="w-full max-h-40 rounded-md object-cover"
                      />
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </article>
      )}

      {/* Full Standing Ledger */}
      <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-sm dark:shadow-none overflow-hidden">
        {entries.length === 0 ? (
          <div className="p-gutter-xl text-center flex flex-col items-center gap-2">
            <SketchIcon
              name="receipt_long"
              className="text-headline-lg text-light-on-surface-variant dark:text-dark-on-surface-variant"
            />
            <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              Clean Vault &amp; Ledger
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
              Your starting personal vault balance is {formatCurrency(0, currencyMeta.code)}. Checkpoint proofs, forfeits, and personal stake locks will be logged here as you compete.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
                  <th className="py-3 px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Timestamp
                  </th>
                  <th className="py-3 px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Event
                  </th>
                  <th className="py-3 px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Summary
                  </th>
                  <th className="py-3 px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase text-right">
                    Personal Vault
                  </th>
                  <th className="py-3 px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase text-right">
                    ELO / Honor
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-gutter-md px-gutter-md font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap">
                      {entry.timestampUtc}
                    </td>
                    <td className="py-gutter-md px-gutter-md font-title text-title-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                      {entry.type}
                    </td>
                    <td className="py-gutter-md px-gutter-md font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                      <div>{entry.summary}</div>
                      {entry.proofMediaUrl && isSafeMediaUrl(entry.proofMediaUrl) && (
                        <div className="mt-1.5">
                          {entry.proofMediaType === 'video' ? (
                            <video
                              src={entry.proofMediaUrl}
                              controls
                              playsInline
                              className="w-36 h-20 rounded object-cover bg-black"
                            />
                          ) : entry.proofMediaType === 'file' ? (
                            <a
                              href={entry.proofMediaUrl}
                              target="_blank"
                              rel="noreferrer"
                              download={entry.proofFileName || undefined}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] text-burnished-amber hover:border-burnished-amber"
                            >
                              <SketchIcon name="description" className="text-[14px]" />
                              <span className="truncate max-w-[200px]">
                                {entry.proofFileName || 'Proof document'}
                              </span>
                              {entry.proofFileSize ? (
                                <span>({formatFileSize(entry.proofFileSize)})</span>
                              ) : null}
                            </a>
                          ) : (
                            <img
                              src={entry.proofMediaUrl}
                              alt={entry.proofFileName || 'Proof thumbnail'}
                              className="w-28 h-16 rounded object-cover border border-light-outline-variant dark:border-dark-outline-variant"
                            />
                          )}
                        </div>
                      )}
                      <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                        {entry.txHash}
                      </div>
                    </td>
                    <td
                      className={`py-gutter-md px-gutter-md font-mono text-mono-md tabular-nums text-right whitespace-nowrap ${
                        entry.matchMode === 'online'
                          ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          : entry.amountDelta > 0
                            ? 'text-success'
                            : entry.amountDelta < 0
                              ? 'text-terracotta'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {entry.matchMode === 'online'
                        ? `Online (No ${currencyMeta.symbol})`
                        : formatCurrency(entry.amountDelta, currencyMeta.code, {
                            signed: entry.amountDelta !== 0,
                          })}
                    </td>
                    <td className="py-gutter-md px-gutter-md font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums text-right whitespace-nowrap">
                      {entry.eloDelta >= 0 ? `+${entry.eloDelta}` : entry.eloDelta} ELO •{' '}
                      {entry.honorDelta >= 0 ? `+${entry.honorDelta}` : entry.honorDelta} Honor
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  );
};
