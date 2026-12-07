import React from 'react';
import { Challenge, FeedItem, ThemeMode, UserAccount } from '../types';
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
  SlingButton,
} from './TactileControls';
import { SketchIcon } from './SketchIcon';

interface ArenaViewProps {
  user: UserAccount;
  theme: ThemeMode;
  challenge: Challenge;
  feed: FeedItem[];
  elo: number;
  honor: number;
  accuracy: number;
  walletBalance: number;
  utcClock: string;
  onOpenNewChallenge: () => void;
  onOpenCheckIn: () => void;
  onToggleDialRun: () => void;
  onSlingProof: () => void;
  onCompleteRun: () => void;
  onForfeit: () => void;
  onToggleStake: (locked: boolean) => void;
  onChangeStakeAmount: (amount: number) => void;
  onFeedArm: (id: string) => void;
  onFeedUndo: (id: string) => void;
  onFeedSettle: (id: string) => void;
}

export const ArenaView: React.FC<ArenaViewProps> = ({
  user,
  theme,
  challenge,
  feed,
  elo,
  honor,
  accuracy,
  walletBalance,
  utcClock,
  onOpenNewChallenge,
  onOpenCheckIn,
  onToggleDialRun,
  onSlingProof,
  onCompleteRun,
  onForfeit,
  onToggleStake,
  onChangeStakeAmount,
  onFeedArm,
  onFeedUndo,
  onFeedSettle,
}) => {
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
  const maxStake = Math.max(500, Math.floor(totalAvailablePool / 50) * 50);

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
              No active recalibrations or challenges yet.
            </p>
          ) : (
            feed.map((item) => (
              <div
                key={item.id}
                className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm flex items-center justify-between gap-gutter-sm"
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
              No active recalibrations or challenges yet.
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
              No active recalibrations or challenges yet. Start a sprint or challenge a room seat to populate this feed.
            </p>
          ) : (
            feed.map((item) => (
              <div
                key={item.id}
                className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-md"
              >
                <div className="flex items-start gap-gutter-sm">
                  <StatusMark
                    status={feedStatusToMark(item.status)}
                    size={18}
                    strokeWidth={2}
                    color={item.kind === 'recalibration' ? '#D97706' : '#C25934'}
                    doneColor="#15803D"
                    strike={false}
                    className="mt-0.5 shrink-0"
                  />
                  <div>
                    <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                      {item.title}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.description}
                    </p>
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

  return (
    <>
      {/* Challenge Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-sm md:gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs lg:gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-xs lg:gap-gutter-sm">
            <span className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm tabular-nums">
              {challenge.ratingTier}
            </span>
            <span className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm md:text-label-md">
              {challenge.levelBadge}
            </span>
          </div>

          <div className="flex items-center justify-between gap-gutter-sm">
            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
              {challenge.title}
            </h1>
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
            className="inline-flex items-center gap-gutter-xs px-gutter-md lg:px-gutter-lg py-gutter-sm rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md lg:text-label-lg shadow-sm dark:shadow-none hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-150 whitespace-nowrap"
          >
            + New Challenge
          </button>
        </MagnetWrap>
      </section>

      {/* Tablet Top Metric Strip */}
      <MetricGauges theme={theme} elo={elo} honor={honor} accuracy={accuracy} variant="tablet" />

      {/* Main Responsive Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start">
        {/* Left Column: Chronograph Dial + Desktop Feed */}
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

            {/* Action Controls Row */}
            <div className="w-full flex flex-wrap items-center justify-center gap-gutter-sm lg:gap-gutter-md">
              <MagnetWrap padding={28} strength={11} maxOffset={4} className="sm:flex-initial">
                <button
                  type="button"
                  onClick={onOpenCheckIn}
                  aria-label="Checkpoint Check-In"
                  title="Checkpoint Check-In"
                  className="w-12 h-12 sm:w-auto sm:h-auto inline-flex items-center justify-center gap-gutter-xs lg:gap-gutter-sm sm:px-gutter-md lg:px-gutter-lg sm:py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md lg:text-label-lg hover:opacity-95 transition-transform duration-150 active:scale-95 whitespace-nowrap cursor-pointer"
                >
                  <SketchIcon name="photo_camera" className="text-title-md sm:text-title-sm lg:text-title-md" />
                  <span className="hidden sm:inline">Checkpoint Check-In</span>
                </button>
              </MagnetWrap>

              <div className="flex items-center gap-gutter-sm">
                <SlingButton onSling={onSlingProof} />
                <span className="hidden lg:inline font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Sling Proof
                </span>
              </div>

              {(challenge.elapsedSeconds > 0 || challenge.checkpointsCount > 0) && !challenge.forfeited && (
                <button
                  type="button"
                  onClick={onCompleteRun}
                  aria-label="Complete Run"
                  title="Complete Run & Claim Standing"
                  className="h-10 px-gutter-md rounded-full bg-success text-on-success font-label text-label-md inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
                >
                  <SketchIcon name="verified" className="text-[17px]" />
                  <span>Complete Run</span>
                </button>
              )}

              <div className="hidden md:block">
                <HoldButton
                  idleText="Hold to Forfeit"
                  doneText="Forfeited"
                  onConfirm={onForfeit}
                />
              </div>

              <div className="md:hidden">
                <HoldButton
                  idleText="Hold to Forfeit"
                  doneText="Forfeited"
                  icon="flag"
                  doneIcon="check"
                  mobileIconOnly={true}
                  onConfirm={onForfeit}
                />
              </div>
            </div>

            {/* Verification Bar */}
            <div className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm md:px-gutter-md py-gutter-xs md:py-gutter-sm flex items-center justify-between gap-gutter-xs md:gap-gutter-sm">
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
                  {challenge.forfeited ? (
                    <span>Sprint Forfeited • Chronograph Reset (00:00)</span>
                  ) : (
                    <>
                      <span className="hidden md:inline">Track 1 Live Camera Proof (EXIF + UTC Locked)</span>
                      <span className="md:hidden">Track 1 Live Proof (EXIF + UTC)</span>
                    </>
                  )}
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

        {/* Mobile Metric Gauges (between Dial card and ReflectiveCard on mobile) */}
        <div className="col-span-1 md:hidden">
          <MetricGauges theme={theme} elo={elo} honor={honor} accuracy={accuracy} variant="mobile" />
        </div>

        {/* Right Column: Desktop Gauges + ReflectiveCard + Stake Finalization */}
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

          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md lg:p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-sm lg:gap-gutter-md">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-title text-title-sm lg:text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Stake Finalization
                </h3>
                <p className="hidden md:block font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="hidden lg:inline">
                    {challenge.stakeLocked
                      ? `₹${challenge.stakeAmount} locked • Click capsule to release`
                      : `₹${challenge.stakeAmount} escrow • Releases on verified checkpoint`}
                  </span>
                  <span className="lg:hidden">₹{challenge.stakeAmount} escrow</span>
                </p>
              </div>
              <span className="font-mono text-mono-sm md:text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                ₹{challenge.stakeAmount}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                <span>₹100</span>
                <span className="font-label text-label-sm">
                  {challenge.stakeLocked ? 'Stake Locked in Escrow' : 'Dial Stake Allocation'}
                </span>
                <span>₹{maxStake}</span>
              </div>
              <ElasticSlider
                value={challenge.stakeAmount}
                startingValue={100}
                maxValue={maxStake}
                isStepped={true}
                stepSize={50}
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
                ariaLabel="Adjust escrow stake amount"
                className="w-full"
              />
            </div>

            <SlideCommit
              amount={challenge.stakeAmount}
              locked={challenge.stakeLocked}
              onToggle={onToggleStake}
            />
          </article>
        </div>
      </div>

      {/* Tablet & Mobile Feed (below grid) */}
      {renderFeedSection('tablet')}
      {renderFeedSection('mobile')}
    </>
  );
};
