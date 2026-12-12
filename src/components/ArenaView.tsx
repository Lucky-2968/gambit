import React, { useEffect, useMemo, useState } from 'react';
import { formatCurrency, getCurrencyMeta } from '../lib/currency';
import {
  calculateDifficultyAndElo,
  computeTopicBaseline,
  formatDurationShort,
  TOPIC_CATEGORIES,
} from '../lib/difficulty';
import {
  fetchTopicBaselineFromDb,
  formatFileSize,
  isSafeMediaUrl,
} from '../lib/gambitSupabase';
import {
  BlueprintItem,
  Challenge,
  ChessVerdict,
  CurrencyCode,
  DifficultyTier,
  FeedItem,
  MatchMode,
  RunRecord,
  ThemeMode,
  UserAccount,
} from '../types';
import { ChronographDial } from './ChronographDial';
import { MetricGauges } from './MetricGauges';
import ElasticSlider from './reactbits/ElasticSlider';
import StatusMark, { StatusMarkState } from './reactbits/StatusMark';
import { ReflectiveCard } from './ReflectiveCard';
import {
  FuseButton,
  HoldButton,
  MagnetWrap,
  SlideCommit,
} from './TactileControls';
import { SketchIcon } from './SketchIcon';

export interface VerdictResultSummary {
  runTitle: string;
  verdict: ChessVerdict;
  breakdown: string;
  actualSeconds: number;
  targetSeconds: number;
  baselineSeconds?: number;
  difficulty: string;
  evaluatedHardnessScore?: number;
  matchMode: MatchMode;
  eloDelta: number;
}

interface ArenaViewProps {
  user: UserAccount;
  theme: ThemeMode;
  challenge: Challenge;
  hasActiveRun: boolean;
  blueprints: BlueprintItem[];
  forfeitLogs: RunRecord[];
  historicalRuns?: RunRecord[];
  lastVerdict: VerdictResultSummary | null;
  feed: FeedItem[];
  elo: number;
  honor: number;
  accuracy: number;
  walletBalance: number;
  currency?: CurrencyCode;
  utcClock: string;
  onLaunchConfiguredRun: (data: {
    title: string;
    taskDescription: string;
    category: string;
    durationMinutes: number;
    stakeAmount: number;
    difficulty: DifficultyTier;
    evaluatedHardnessScore: number;
    matchMode: MatchMode;
  }) => void;
  onOpenNewChallenge: () => void;
  onOpenCheckIn: () => void;
  onToggleDialRun: () => void;
  onExtendTime: (extraMinutes: number) => void;
  onCompleteRun: () => void;
  onOpenForfeitModal: () => void;
  onRetryForfeit: (run: RunRecord) => void;
  onDeleteForfeit: (runId: string) => void;
  onDismissVerdict: () => void;
  onToggleStake: (locked: boolean) => void;
  onChangeStakeAmount: (amount: number) => void;
  onFeedArm: (id: string) => void;
  onFeedUndo: (id: string) => void;
  onFeedSettle: (id: string) => void;
}

function getVerdictStyle(verdict: ChessVerdict): string {
  switch (verdict) {
    case 'Mythical':
      return 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/45';
    case 'Brilliant':
      return 'bg-burnished-amber/20 text-burnished-amber border-burnished-amber/50';
    case 'Great':
      return 'bg-success/15 text-success border-success/40';
    case 'Good':
      return 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border-light-outline-variant dark:border-dark-outline-variant';
    case 'Nice':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40';
    case 'Inaccurate':
      return 'bg-burnished-amber/10 text-burnished-amber border-burnished-amber/30';
    case 'Blunder':
      return 'bg-terracotta/15 text-terracotta border-terracotta/40';
  }
}

export const ArenaView: React.FC<ArenaViewProps> = ({
  user,
  theme,
  challenge,
  hasActiveRun,
  blueprints,
  forfeitLogs,
  historicalRuns = [],
  lastVerdict,
  feed,
  elo,
  honor,
  accuracy,
  walletBalance,
  currency,
  utcClock,
  onLaunchConfiguredRun,
  onOpenNewChallenge,
  onOpenCheckIn,
  onToggleDialRun,
  onExtendTime,
  onCompleteRun,
  onOpenForfeitModal,
  onRetryForfeit,
  onDeleteForfeit,
  onDismissVerdict,
  onToggleStake,
  onChangeStakeAmount,
  onFeedArm,
  onFeedUndo,
  onFeedSettle,
}) => {
  const currencyMeta = useMemo(
    () => getCurrencyMeta(currency ?? user.currency),
    [currency, user.currency]
  );

  // Idle Selection & Configuration state
  const [setupMode, setSetupMode] = useState<MatchMode>('personal');
  const [setupTitle, setSetupTitle] = useState('Focused Execution Block');
  const [setupDescription, setSetupDescription] = useState(
    'Complete the planned deliverable, run self-verification checks, and log checkpoint proof.'
  );
  const [setupCategory, setSetupCategory] = useState('DEEP WORK');
  const [setupDuration, setSetupDuration] = useState(45);
  const [setupStake, setSetupStake] = useState(0);
  const [customExtendMins, setCustomExtendMins] = useState(5);
  const [communityBaseline, setCommunityBaseline] = useState<{
    communityCount: number;
    communityAvgSeconds: number | null;
  }>({ communityCount: 0, communityAvgSeconds: null });

  const trackedCategory = hasActiveRun ? challenge.category : setupCategory;
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void fetchTopicBaselineFromDb(trackedCategory).then((res) => {
        if (active) setCommunityBaseline(res);
      });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [trackedCategory]);

  const setupBaselineStats = useMemo(
    () =>
      computeTopicBaseline({
        category: setupCategory,
        communityCount: communityBaseline.communityCount,
        communityAvgSeconds: communityBaseline.communityAvgSeconds,
        localRuns: historicalRuns,
      }),
    [
      communityBaseline.communityAvgSeconds,
      communityBaseline.communityCount,
      historicalRuns,
      setupCategory,
    ]
  );

  const setupCalc = useMemo(
    () =>
      calculateDifficultyAndElo(setupCategory, setupDuration, {
        taskDescription: setupDescription,
        baselineSeconds: setupBaselineStats.blendedBaselineSeconds,
      }),
    [
      setupBaselineStats.blendedBaselineSeconds,
      setupCategory,
      setupDescription,
      setupDuration,
    ]
  );

  const activeBaselineStats = useMemo(
    () =>
      computeTopicBaseline({
        category: challenge.category,
        communityCount: communityBaseline.communityCount,
        communityAvgSeconds: communityBaseline.communityAvgSeconds,
        localRuns: historicalRuns,
      }),
    [
      challenge.category,
      communityBaseline.communityAvgSeconds,
      communityBaseline.communityCount,
      historicalRuns,
    ]
  );

  const activeRunCalc = useMemo(
    () =>
      calculateDifficultyAndElo(
        challenge.category,
        Math.max(5, Math.round(challenge.targetSeconds / 60)),
        {
          taskDescription: challenge.taskDescription,
          baselineSeconds: challenge.baselineSeconds ?? activeBaselineStats.blendedBaselineSeconds,
        }
      ),
    [
      activeBaselineStats.blendedBaselineSeconds,
      challenge.baselineSeconds,
      challenge.category,
      challenge.targetSeconds,
      challenge.taskDescription,
    ]
  );

  const activeFeedCount = feed.filter((item) => item.status !== 'settled').length;

  const progressRatio =
    challenge.targetSeconds > 0
      ? Math.min(1, Math.max(0, challenge.elapsedSeconds / challenge.targetSeconds))
      : 0;

  const sprintMarkStatus: StatusMarkState = challenge.forfeited
    ? 'failed'
    : challenge.elapsedSeconds >= challenge.targetSeconds
      ? 'done'
      : challenge.isRunning
        ? 'running'
        : 'pending';

  const feedStatusToMark = (status: FeedItem['status']): StatusMarkState =>
    status === 'settled' ? 'done' : status === 'armed' ? 'running' : 'pending';

  const accentColor = theme === 'dark' ? '#FFB77D' : '#8D4B00';
  const trackColor = theme === 'dark' ? '#353532' : '#E5DDD0';
  const thumbColor = theme === 'dark' ? '#FAF7F2' : '#1C1917';
  const totalAvailablePool = walletBalance + (challenge.stakeLocked ? challenge.stakeAmount : 0);
  const maxStake = Math.max(
    currencyMeta.maxDefaultCap,
    Math.floor(Math.max(totalAvailablePool, challenge.stakeAmount) / currencyMeta.step) *
      currencyMeta.step
  );
  const maxSetupStake = Math.max(
    currencyMeta.maxDefaultCap,
    Math.floor(Math.max(walletBalance, setupStake) / currencyMeta.step) * currencyMeta.step
  );

  const handleApplyBlueprint = (bp: BlueprintItem) => {
    setSetupTitle(bp.title);
    setSetupDescription(bp.description || '');
    setSetupCategory(bp.category);
    setSetupDuration(bp.durationMinutes);
  };

  const handleLaunchFromIdle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupTitle.trim()) return;
    onLaunchConfiguredRun({
      title: setupTitle.trim(),
      taskDescription: setupDescription.trim(),
      category: setupCategory.trim().toUpperCase() || 'DEEP WORK',
      durationMinutes: setupDuration,
      stakeAmount: setupMode === 'personal' ? setupStake : 0,
      difficulty: setupCalc.difficulty,
      evaluatedHardnessScore: setupCalc.evaluatedHardnessScore,
      matchMode: setupMode,
    });
  };

  const renderFeedSection = (layoutMode: 'desktop' | 'tablet' | 'mobile') => {
    if (layoutMode === 'mobile') {
      return (
        <article className="md:hidden rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md shadow-sm dark:shadow-none flex flex-col gap-gutter-sm">
          <header className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Recalibration &amp; Challenge Feed
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {activeFeedCount}
            </span>
          </header>
          {feed.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-2">
              No active recalibrations or notices.
            </p>
          ) : (
            feed.map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-3.5 flex items-center justify-between gap-gutter-sm"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <StatusMark
                    status={feedStatusToMark(item.status)}
                    size={16}
                    strokeWidth={2}
                    color={accentColor}
                    doneColor="#15803D"
                    strike={false}
                    className="mt-0.5 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                      {item.title}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.mobileDescription}
                    </p>
                    {item.proofMediaUrl && isSafeMediaUrl(item.proofMediaUrl) && (
                      <div className="mt-1.5">
                        {item.proofMediaType === 'video' ? (
                          <video
                            src={item.proofMediaUrl}
                            controls
                            playsInline
                            className="w-32 h-20 rounded object-cover bg-black"
                          />
                        ) : item.proofMediaType === 'file' ? (
                          <a
                            href={item.proofMediaUrl}
                            target="_blank"
                            rel="noreferrer"
                            download={item.proofFileName || undefined}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] text-burnished-amber"
                          >
                            <SketchIcon name="description" className="text-[14px]" />
                            <span className="truncate max-w-[160px]">{item.proofFileName || 'Proof File'}</span>
                          </a>
                        ) : (
                          <img
                            src={item.proofMediaUrl}
                            alt={item.proofFileName || item.title}
                            className="w-28 h-16 rounded object-cover"
                          />
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <FuseButton
                  idleLabel={item.mobileIdleLabel}
                  settledLabel={item.tabletSettledLabel ?? item.settledLabel}
                  idleIcon="bolt"
                  undoIcon="undo"
                  settledIcon="check"
                  mobileIconOnly={true}
                  status={item.status}
                  onArm={() => onFeedArm(item.id)}
                  onUndo={() => onFeedUndo(item.id)}
                  onSettle={() => onFeedSettle(item.id)}
                />
              </div>
            ))
          )}
        </article>
      );
    }

    if (layoutMode === 'tablet') {
      return (
        <article className="hidden md:flex lg:hidden rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm dark:shadow-none flex-col gap-gutter-sm">
          <header className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Recalibration &amp; Challenge Feed
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {activeFeedCount} Active
            </span>
          </header>
          {feed.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-2">
              No active recalibrations or notices.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-gutter-md">
              {feed.map((item) => (
                <div
                  key={item.id}
                  className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <StatusMark
                      status={feedStatusToMark(item.status)}
                      size={16}
                      strokeWidth={2}
                      color={accentColor}
                      doneColor="#15803D"
                      strike={false}
                      className="mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                        {item.title}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {item.tabletDescription}
                      </p>
                      {item.proofMediaUrl && isSafeMediaUrl(item.proofMediaUrl) && (
                        <div className="mt-1.5">
                          {item.proofMediaType === 'video' ? (
                            <video
                              src={item.proofMediaUrl}
                              controls
                              playsInline
                              className="w-36 h-20 rounded object-cover bg-black"
                            />
                          ) : item.proofMediaType === 'file' ? (
                            <a
                              href={item.proofMediaUrl}
                              target="_blank"
                              rel="noreferrer"
                              download={item.proofFileName || undefined}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] text-burnished-amber"
                            >
                              <SketchIcon name="description" className="text-[14px]" />
                              <span className="truncate max-w-[160px]">{item.proofFileName || 'Proof File'}</span>
                            </a>
                          ) : (
                            <img
                              src={item.proofMediaUrl}
                              alt={item.proofFileName || item.title}
                              className="w-28 h-16 rounded object-cover"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <FuseButton
                    idleLabel={item.idleLabel}
                    settledLabel={item.tabletSettledLabel ?? item.settledLabel}
                    status={item.status}
                    onArm={() => onFeedArm(item.id)}
                    onUndo={() => onFeedUndo(item.id)}
                    onSettle={() => onFeedSettle(item.id)}
                  />
                </div>
              ))}
            </div>
          )}
        </article>
      );
    }

    return (
      <article className="hidden lg:flex rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm dark:shadow-none flex-col gap-gutter-md">
        <header className="flex items-center justify-between">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Recalibration &amp; Challenge Feed
          </h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {activeFeedCount} Active
          </span>
        </header>

        <div className="flex flex-col gap-gutter-sm">
          {feed.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-2">
              No active recalibrations or notices.
            </p>
          ) : (
            feed.map((item) => (
              <div
                key={item.id}
                className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-md"
              >
                <div className="flex items-start gap-gutter-sm min-w-0">
                  <StatusMark
                    status={feedStatusToMark(item.status)}
                    size={18}
                    strokeWidth={2}
                    color={item.kind === 'recalibration' ? '#D97706' : '#C25934'}
                    doneColor="#15803D"
                    strike={false}
                    className="mt-0.5 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                      {item.title}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.description}
                    </p>
                    {item.proofMediaUrl && isSafeMediaUrl(item.proofMediaUrl) && (
                      <div className="mt-2 flex items-center gap-3">
                        {item.proofMediaType === 'video' ? (
                          <video
                            src={item.proofMediaUrl}
                            controls
                            playsInline
                            className="w-40 h-24 rounded-md object-cover bg-black"
                          />
                        ) : item.proofMediaType === 'file' ? (
                          <a
                            href={item.proofMediaUrl}
                            target="_blank"
                            rel="noreferrer"
                            download={item.proofFileName || undefined}
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-mono text-[11px] text-burnished-amber hover:border-burnished-amber"
                          >
                            <SketchIcon name="description" className="text-[16px]" />
                            <span className="truncate max-w-[240px]">
                              {item.proofFileName || 'Supporting proof file'}
                            </span>
                            {item.proofTimestampUtc && (
                              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                • {item.proofTimestampUtc}
                              </span>
                            )}
                          </a>
                        ) : (
                          <img
                            src={item.proofMediaUrl}
                            alt={item.proofFileName || item.title}
                            className="w-32 h-20 rounded-md object-cover border border-light-outline-variant dark:border-dark-outline-variant"
                          />
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <FuseButton
                  idleLabel={item.idleLabel}
                  settledLabel={item.settledLabel}
                  status={item.status}
                  onArm={() => onFeedArm(item.id)}
                  onUndo={() => onFeedUndo(item.id)}
                  onSettle={() => onFeedSettle(item.id)}
                />
              </div>
            ))
          )}
        </div>
      </article>
    );
  };

  // =========================================================================
  // IDLE ENTRY VIEW: Selection & Configuration First (when no active run)
  // =========================================================================
  if (!hasActiveRun) {
    return (
      <div className="flex flex-col gap-gutter-lg">
        <section className="flex flex-wrap items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm text-burnished-amber">
              Arena Setup • Choose Mode, Topic &amp; Duration First
            </span>
            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
              Configure Your Sprint
            </h1>
          </div>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {utcClock}
          </span>
        </section>

        {/* Latest Chess-Style Completion Verdict Banner */}
        {lastVerdict && (
          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-burnished-amber/45 p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`px-3 py-1 rounded-full border font-mono text-mono-sm font-semibold ${getVerdictStyle(
                    lastVerdict.verdict
                  )}`}
                >
                  Verdict: {lastVerdict.verdict}
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Final Time {formatDurationShort(lastVerdict.actualSeconds)} /{' '}
                  {formatDurationShort(lastVerdict.targetSeconds)} • {lastVerdict.difficulty}
                  {typeof lastVerdict.evaluatedHardnessScore === 'number' &&
                  lastVerdict.evaluatedHardnessScore > 0
                    ? ` (${lastVerdict.evaluatedHardnessScore}/100)`
                    : ''}
                </span>
              </div>
              <div className="flex items-center gap-3">
                {lastVerdict.matchMode === 'online' && (
                  <span className="font-mono text-mono-sm text-success font-semibold tabular-nums">
                    {lastVerdict.eloDelta >= 0 ? `+${lastVerdict.eloDelta}` : lastVerdict.eloDelta} ELO
                  </span>
                )}
                <button
                  type="button"
                  onClick={onDismissVerdict}
                  aria-label="Dismiss verdict"
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface cursor-pointer"
                >
                  <SketchIcon name="close" className="text-[18px]" />
                </button>
              </div>
            </div>
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              {lastVerdict.runTitle}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {lastVerdict.breakdown}
            </p>
          </article>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Left 7 cols: Sprint Setup Form */}
          <form
            onSubmit={handleLaunchFromIdle}
            className="lg:col-span-7 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-md"
          >
            {/* Match Mode Toggle */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                1. Choose Match Mode
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                <button
                  type="button"
                  onClick={() => setSetupMode('personal')}
                  className={`p-3 rounded-lg text-left transition-colors cursor-pointer ${
                    setupMode === 'personal'
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                  }`}
                >
                  <div className="font-title text-title-sm">Personal Match</div>
                  <div className="font-body text-[12px] opacity-85">
                    Self-stake ({currencyMeta.symbol}) optional • Unranked
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setSetupMode('online')}
                  className={`p-3 rounded-lg text-left transition-colors cursor-pointer ${
                    setupMode === 'online'
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                  }`}
                >
                  <div className="font-title text-title-sm">Online Ranked</div>
                  <div className="font-body text-[12px] opacity-85">
                    Dynamic Difficulty &amp; ELO from topic + duration • Zero money
                  </div>
                </button>
              </div>
            </div>

            {/* Challenge Title, Task Description & Topic */}
            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  2. Challenge Title
                </span>
                <input
                  type="text"
                  required
                  value={setupTitle}
                  onChange={(e) => setSetupTitle(e.target.value)}
                  placeholder="What are you completing this block?"
                  className="h-11 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Task Description
                </span>
                <textarea
                  rows={2}
                  value={setupDescription}
                  onChange={(e) => setSetupDescription(e.target.value)}
                  placeholder="Describe specifically what needs to be built, solved, studied, or delivered..."
                  className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Topic / Category
                  </span>
                  <input
                    type="text"
                    value={setupCategory}
                    onChange={(e) => setSetupCategory(e.target.value)}
                    className="h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3.5 text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  {TOPIC_CATEGORIES.slice(0, 6).map((t) => (
                    <button
                      key={t.label}
                      type="button"
                      onClick={() => setSetupCategory(t.label)}
                      className={`px-3 py-1.5 rounded-full font-mono text-[10px] border transition-colors cursor-pointer ${
                        setupCategory.trim().toUpperCase() === t.label
                          ? 'border-burnished-amber bg-burnished-amber/15 text-burnished-amber'
                          : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Duration & Mode-Scoped Stakes / ELO */}
            <div className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    3. Target Timer Duration
                  </span>
                  <span className="font-mono text-mono-md text-burnished-amber tabular-nums">
                    {setupDuration} minutes
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[25, 45, 60, 90, 120].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setSetupDuration(mins)}
                      className={`px-3.5 py-1.5 rounded-full font-mono text-mono-sm border cursor-pointer ${
                        setupDuration === mins
                          ? 'border-burnished-amber bg-burnished-amber/15 text-burnished-amber'
                          : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
                <ElasticSlider
                  value={setupDuration}
                  startingValue={5}
                  maxValue={180}
                  isStepped={true}
                  stepSize={5}
                  onChange={setSetupDuration}
                  leftIcon={null}
                  rightIcon={null}
                  valuePosition="none"
                  thumb={true}
                  thickness={6}
                  activeThickness={10}
                  maxStretch={24}
                  bounce={0.45}
                  trackColor={trackColor}
                  rangeColor={accentColor}
                  thumbColor={thumbColor}
                  ariaLabel="Target timer duration in minutes"
                  className="w-full"
                />
              </div>

              {setupMode === 'personal' && (
                <div className="flex flex-col gap-2.5 pt-3.5 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Self-Stake Amount (Vault: {formatCurrency(walletBalance, currencyMeta.code)})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {currencyMeta.symbol}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={Math.max(maxSetupStake, 1000000)}
                        step={currencyMeta.step}
                        value={setupStake}
                        onChange={(e) =>
                          setSetupStake(Math.max(0, Math.round(Number(e.target.value) || 0)))
                        }
                        aria-label="Custom self-stake amount"
                        className="w-24 h-8 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-2 font-mono text-mono-sm text-right text-burnished-amber tabular-nums focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                      />
                    </div>
                  </div>
                  <ElasticSlider
                    value={Math.min(maxSetupStake, setupStake)}
                    startingValue={0}
                    maxValue={maxSetupStake}
                    isStepped={true}
                    stepSize={currencyMeta.step}
                    onChange={setSetupStake}
                    leftIcon={null}
                    rightIcon={null}
                    valuePosition="none"
                    thumb={true}
                    thickness={6}
                    activeThickness={10}
                    maxStretch={24}
                    bounce={0.45}
                    trackColor={trackColor}
                    rangeColor={accentColor}
                    thumbColor={thumbColor}
                    ariaLabel="Personal vault stake amount"
                    className="w-full"
                  />
                  {setupStake > walletBalance && (
                    <span className="font-mono text-[11px] text-burnished-amber">
                      Add funds in Vault &amp; Audit before locking {formatCurrency(setupStake, currencyMeta.code)}.
                    </span>
                  )}
                </div>
              )}

              <div className="rounded-lg bg-burnished-amber/10 border border-burnished-amber/30 p-4 flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-mono-sm">
                  <span className="inline-flex items-center gap-2 text-burnished-amber font-semibold">
                    <span className="px-2.5 py-0.5 rounded-full border border-burnished-amber/40 bg-burnished-amber/15">
                      Evaluated Hardness: {setupCalc.difficulty}
                    </span>
                    <span className="tabular-nums">{setupCalc.evaluatedHardnessScore}/100</span>
                  </span>
                  <span className="text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {setupMode === 'online'
                      ? `+${setupCalc.eloReward} / -${setupCalc.eloPenalty} ELO`
                      : `Baseline ${formatDurationShort(setupBaselineStats.blendedBaselineSeconds)}`}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  {setupCalc.hardnessExplanation}
                </p>
                <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Baseline time: {formatDurationShort(setupBaselineStats.blendedBaselineSeconds)} •{' '}
                  {setupBaselineStats.sourceLabel}.{' '}
                  {setupMode === 'online'
                    ? 'More allowed time lowers time pressure; finishing faster than baseline with proof boosts your verdict.'
                    : 'More allowed time lowers time pressure; completing noticeably faster than baseline prompts proof verification.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Timer starts when you launch your configured sprint.
              </span>
              <button
                type="submit"
                className="px-gutter-xl py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md inline-flex items-center gap-2 hover:opacity-95 transition-opacity cursor-pointer"
              >
                <SketchIcon name="play_arrow" className="text-[18px]" />
                <span>Start Run in Arena</span>
              </button>
            </div>
          </form>

          {/* Right 5 cols: Blueprints Quick-Pick + Forfeit Retry Reminders */}
          <div className="lg:col-span-5 flex flex-col gap-gutter-md">
            <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md shadow-sm dark:shadow-none flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Blueprint Presets
                </h2>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Click to load
                </span>
              </div>
              <div className="flex flex-col gap-2.5">
                {blueprints.slice(0, 4).map((bp) => {
                  const bpCalc = calculateDifficultyAndElo(bp.category, bp.durationMinutes, {
                    taskDescription: bp.description,
                  });
                  return (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() => handleApplyBlueprint(bp)}
                      className="text-left rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/70 dark:bg-dark-surface-container/70 hover:border-burnished-amber p-3.5 sm:p-4 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                          {bp.title}
                        </span>
                        <span className="font-mono text-[11px] text-burnished-amber shrink-0">
                          {bp.durationMinutes}m • {bpCalc.difficulty} ({bpCalc.evaluatedHardnessScore})
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                        {bp.category}
                      </p>
                    </button>
                  );
                })}
              </div>
            </article>

            {forfeitLogs.length > 0 && (
              <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-terracotta/40 p-gutter-md shadow-sm dark:shadow-none flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    Saved Forfeit Reminders
                  </h2>
                  <span className="font-mono text-mono-sm text-terracotta tabular-nums">
                    {forfeitLogs.length}
                  </span>
                </div>
                <div className="flex flex-col gap-2.5">
                  {forfeitLogs.slice(0, 3).map((run) => (
                    <div
                      key={run.id}
                      className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-4 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                          {run.title}
                        </span>
                        <span className="font-mono text-[11px] text-terracotta shrink-0 tabular-nums">
                          {formatDurationShort(run.elapsedSeconds)} /{' '}
                          {formatDurationShort(run.targetSeconds)}
                        </span>
                      </div>
                      {run.forfeitReason && (
                        <p className="font-body text-[12px] text-light-on-surface dark:text-dark-on-surface">
                          Reason: {run.forfeitReason}
                        </p>
                      )}
                      {run.forfeitAdvice && (
                        <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {run.forfeitAdvice}
                        </p>
                      )}
                      <div className="flex items-center justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => onDeleteForfeit(run.id)}
                          aria-label={`Delete forfeit entry ${run.title}`}
                          className="px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-terracotta font-label text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <SketchIcon name="delete" className="text-[13px]" />
                          <span>Delete</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRetryForfeit(run)}
                          className="px-3.5 py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <SketchIcon name="restart_alt" className="text-[13px]" />
                          <span>Retry</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE RUN VIEW: Chronograph Dial, Extend Time, Unified Checkpoint & Sling Proof
  // =========================================================================
  return (
    <>
      {/* Challenge Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-sm md:gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs lg:gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm tabular-nums">
              {challenge.matchMode === 'online'
                ? `Online Ranked • ${challenge.difficulty}`
                : `Personal Match • ${challenge.difficulty}`}
            </span>
            <span className="inline-flex items-center px-3 py-1.5 rounded-full border border-burnished-amber/35 bg-burnished-amber/10 text-burnished-amber font-mono text-[11px] tabular-nums">
              Hardness {challenge.evaluatedHardnessScore ?? activeRunCalc.evaluatedHardnessScore}/100
            </span>
            <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm md:text-label-md">
              {challenge.levelBadge}
            </span>
            <span className="inline-flex items-center px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Baseline {formatDurationShort(challenge.baselineSeconds ?? activeBaselineStats.blendedBaselineSeconds)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="min-w-0 flex flex-col gap-1">
              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                {challenge.title}
              </h1>
              {challenge.taskDescription && (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl">
                  {challenge.taskDescription}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenNewChallenge}
              aria-label="New Challenge"
              title="New Challenge"
              className="md:hidden shrink-0 w-9 h-9 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant inline-flex items-center justify-center shadow-sm dark:shadow-none cursor-pointer"
            >
              <SketchIcon name="add" className="text-title-sm" />
            </button>
          </div>
        </div>

        <MagnetWrap padding={32} strength={10} maxOffset={4.5} className="hidden md:block shrink-0">
          <button
            type="button"
            onClick={onOpenNewChallenge}
            className="inline-flex items-center gap-gutter-xs px-gutter-md lg:px-gutter-lg py-gutter-sm rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md lg:text-label-lg shadow-sm dark:shadow-none hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-150 whitespace-nowrap cursor-pointer"
          >
            + New Challenge
          </button>
        </MagnetWrap>
      </section>

      {/* Tablet Top Metric Strip */}
      <MetricGauges theme={theme} elo={elo} honor={honor} accuracy={accuracy} variant="tablet" />

      {/* Main Responsive Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start">
        {/* Left Column: Chronograph Dial + Extend Time + Unified Proof + Desktop Feed */}
        <div className="col-span-1 md:col-span-7 flex flex-col gap-gutter-md lg:gap-gutter-lg">
          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md md:p-gutter-lg lg:p-gutter-xl shadow-sm dark:shadow-none flex flex-col items-center gap-gutter-md lg:gap-gutter-lg">
            <ChronographDial
              theme={theme}
              elapsedSeconds={challenge.elapsedSeconds}
              targetSeconds={challenge.targetSeconds}
              ghostPacePercent={challenge.ghostPacePercent}
              category={challenge.category}
              isRunning={challenge.isRunning}
              forfeited={challenge.forfeited}
              onToggleRun={onToggleDialRun}
            />

            {/* Extend Time Controls */}
            <div className="w-full rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-1.5">
                <SketchIcon name="timer" className="text-[15px] text-burnished-amber" />
                <span>
                  Extend Target Time ({Math.round(challenge.targetSeconds / 60)}m
                  {(challenge.extendedSeconds ?? 0) > 0
                    ? ` • +${Math.round((challenge.extendedSeconds ?? 0) / 60)}m added`
                    : ''}
                  )
                </span>
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {[5, 10, 15].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => onExtendTime(mins)}
                    className="px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] text-light-on-surface dark:text-dark-on-surface hover:border-burnished-amber cursor-pointer"
                  >
                    +{mins}m
                  </button>
                ))}
                <div className="inline-flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={customExtendMins}
                    onChange={(e) =>
                      setCustomExtendMins(Math.max(1, Math.min(120, Number(e.target.value) || 5)))
                    }
                    aria-label="Custom extend minutes"
                    className="w-14 h-8 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-2.5 font-mono text-[11px] text-center text-light-on-surface dark:text-dark-on-surface"
                  />
                  <button
                    type="button"
                    onClick={() => onExtendTime(customExtendMins)}
                    className="px-3 py-1.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-[11px] cursor-pointer"
                  >
                    +Add
                  </button>
                </div>
              </div>
            </div>

            {/* Action Controls Row (Unified Checkpoint & Sling Proof + Complete Run + Hold to Forfeit) */}
            <div className="w-full flex flex-wrap items-center justify-center gap-gutter-sm lg:gap-gutter-md">
              <MagnetWrap padding={28} strength={11} maxOffset={4} className="sm:flex-initial">
                <button
                  type="button"
                  onClick={onOpenCheckIn}
                  aria-label="Checkpoint & Sling Proof"
                  title="Checkpoint & Sling Proof"
                  className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md lg:px-gutter-lg py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-95 transition-transform duration-150 active:scale-95 whitespace-nowrap cursor-pointer"
                >
                  <SketchIcon name="verified" className="text-title-sm" />
                  <span>Checkpoint &amp; Sling Proof ({challenge.checkpointsCount})</span>
                </button>
              </MagnetWrap>

              {(challenge.elapsedSeconds > 0 || challenge.checkpointsCount > 0) && !challenge.forfeited && (
                <button
                  type="button"
                  onClick={onCompleteRun}
                  aria-label="Complete Run"
                  title="Complete Run & Evaluate Verdict"
                  className="h-10 px-gutter-md rounded-full bg-success text-on-success font-label text-label-md inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
                >
                  <SketchIcon name="check_circle" className="text-[17px]" />
                  <span>Complete Run</span>
                </button>
              )}

              <div className="hidden md:block">
                <HoldButton
                  idleText="Hold to Forfeit"
                  doneText="Open Reflection"
                  onConfirm={onOpenForfeitModal}
                />
              </div>

              <div className="md:hidden">
                <HoldButton
                  idleText="Hold to Forfeit"
                  doneText="Open Reflection"
                  icon="flag"
                  doneIcon="check"
                  mobileIconOnly={true}
                  onConfirm={onOpenForfeitModal}
                />
              </div>
            </div>

            {/* Attached Media / File Proof Preview (if submitted) */}
            {challenge.proofMediaUrl && isSafeMediaUrl(challenge.proofMediaUrl) && (
              <div className="w-full rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {challenge.proofMediaType === 'video' ? (
                    <video
                      src={challenge.proofMediaUrl}
                      controls
                      playsInline
                      className="w-28 h-20 rounded-md object-cover bg-black shrink-0"
                    />
                  ) : challenge.proofMediaType === 'file' ? (
                    <div className="w-12 h-12 rounded-lg bg-burnished-amber/15 text-burnished-amber flex items-center justify-center shrink-0">
                      <SketchIcon name="description" className="text-[24px]" />
                    </div>
                  ) : (
                    <img
                      src={challenge.proofMediaUrl}
                      alt={challenge.proofFileName || 'Latest proof attachment'}
                      className="w-28 h-20 rounded-md object-cover shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                      {challenge.proofFileName || 'Latest Proof Attached'}
                    </p>
                    <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {challenge.checkpointsCount} checkpoint{challenge.checkpointsCount === 1 ? '' : 's'} •{' '}
                      {challenge.proofMediaType === 'video'
                        ? 'Video proof'
                        : challenge.proofMediaType === 'file'
                          ? `File (${challenge.proofMimeType || 'document'})`
                          : 'Image proof'}
                      {challenge.proofFileSize ? ` • ${formatFileSize(challenge.proofFileSize)}` : ''}
                      {challenge.proofTimestampUtc ? ` • ${challenge.proofTimestampUtc}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {challenge.proofMediaType === 'file' && (
                    <a
                      href={challenge.proofMediaUrl}
                      target="_blank"
                      rel="noreferrer"
                      download={challenge.proofFileName || undefined}
                      className="px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-burnished-amber hover:border-burnished-amber"
                    >
                      Open File
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={onOpenCheckIn}
                    className="px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-burnished-amber cursor-pointer"
                  >
                    Replace
                  </button>
                </div>
              </div>
            )}

            {/* Verification Bar */}
            <div className="w-full rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-4 py-3 flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-2 md:gap-gutter-sm min-w-0">
                <StatusMark
                  status={sprintMarkStatus}
                  progress={sprintMarkStatus === 'running' ? progressRatio : undefined}
                  color={accentColor}
                  doneColor="#15803D"
                  errorColor="#C25934"
                  size={18}
                  strokeWidth={2.2}
                  strike={false}
                  className="shrink-0"
                />
                <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface truncate">
                  Flexible Proof Ready • Photo, Video, or File Upload
                </span>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                <span className="hidden lg:inline">{utcClock}</span>
                <span className="lg:hidden">{utcClock.replace('UTC ', '').slice(0, 5)}</span>
              </span>
            </div>
          </article>

          {/* Desktop Feed */}
          {renderFeedSection('desktop')}
        </div>

        {/* Mobile Metric Gauges */}
        <div className="col-span-1 md:hidden">
          <MetricGauges theme={theme} elo={elo} honor={honor} accuracy={accuracy} variant="mobile" />
        </div>

        {/* Right Column: Desktop Gauges + ReflectiveCard + Mode-Scoped Vault or Online ELO Info */}
        <div className="col-span-1 md:col-span-5 flex flex-col gap-gutter-md lg:gap-gutter-lg">
          <MetricGauges theme={theme} elo={elo} honor={honor} accuracy={accuracy} variant="desktop" />

          <ReflectiveCard
            theme={theme}
            name={user.displayName}
            handle={`@${user.username}`}
            seatLabel={`Level ${user.level} • ${user.exp} EXP`}
            levelLabel={user.tierLabel}
            licenseNumber={`GB-${user.id.slice(-4).toUpperCase()}`}
          />

          {challenge.matchMode === 'personal' ? (
            <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md lg:p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-sm lg:gap-gutter-md">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-title text-title-sm lg:text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Personal Stake Finalization
                  </h3>
                  <p className="hidden md:block font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {challenge.stakeLocked
                      ? `${formatCurrency(challenge.stakeAmount, currencyMeta.code)} locked • Click capsule to release`
                      : `Personal matches only • ${formatCurrency(challenge.stakeAmount, currencyMeta.code)} vault allocation`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {currencyMeta.symbol}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={Math.max(maxStake, 1000000)}
                    step={currencyMeta.step}
                    disabled={challenge.stakeLocked}
                    value={challenge.stakeAmount}
                    onChange={(e) =>
                      onChangeStakeAmount(Math.max(0, Math.round(Number(e.target.value) || 0)))
                    }
                    aria-label="Edit personal stake amount"
                    className="w-24 h-8 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-2 font-mono text-mono-sm text-right text-light-on-surface dark:text-dark-on-surface tabular-nums disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  <span>{formatCurrency(0, currencyMeta.code)}</span>
                  <span className="font-label text-label-sm">
                    {challenge.stakeLocked ? 'Stake Locked in Personal Vault' : 'Dial Stake Allocation'}
                  </span>
                  <span>{formatCurrency(maxStake, currencyMeta.code)}</span>
                </div>
                <ElasticSlider
                  value={Math.min(maxStake, challenge.stakeAmount)}
                  startingValue={0}
                  maxValue={maxStake}
                  isStepped={true}
                  stepSize={currencyMeta.step}
                  onChange={onChangeStakeAmount}
                  leftIcon={null}
                  rightIcon={null}
                  valuePosition="none"
                  ticks={true}
                  thumb={true}
                  thickness={6}
                  activeThickness={10}
                  maxStretch={24}
                  bounce={0.45}
                  trackColor={trackColor}
                  rangeColor={accentColor}
                  thumbColor={thumbColor}
                  disabled={challenge.stakeLocked}
                  ariaLabel="Adjust personal stake amount"
                  className="w-full"
                />
              </div>

              <SlideCommit
                amount={challenge.stakeAmount}
                currency={currencyMeta.code}
                locked={challenge.stakeLocked}
                onToggle={onToggleStake}
              />
            </article>
          ) : (
            <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-burnished-amber/40 p-gutter-md lg:p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="font-title text-title-sm lg:text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Online Ranked Stakes
                </h3>
                <span className="px-3 py-1 rounded-full bg-burnished-amber/15 text-burnished-amber font-mono text-mono-sm">
                  {activeRunCalc.difficulty}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {activeRunCalc.rationale}
              </p>
              <div className="pt-3 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center justify-between font-mono text-mono-sm">
                <span className="text-success">Win: +{activeRunCalc.eloReward} ELO</span>
                <span className="text-terracotta">Forfeit: -{activeRunCalc.eloPenalty} ELO</span>
              </div>
            </article>
          )}
        </div>
      </div>

      {/* Tablet & Mobile Feed (below grid) */}
      {renderFeedSection('tablet')}
      {renderFeedSection('mobile')}
    </>
  );
};
