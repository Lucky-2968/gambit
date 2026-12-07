import React, { useMemo } from 'react';
import {
  AuditEntry,
  BlueprintItem,
  Challenge,
  GlassStyle,
  NavTab,
  ReviewSubmission,
  RoomInvite,
  RoomSeat,
  ThemeMode,
} from '../types';
import CardNav, { CardNavItem } from './reactbits/CardNav';
import { SketchIcon } from './SketchIcon';

interface DashboardViewProps {
  theme: ThemeMode;
  glassStyle: GlassStyle;
  tierLabel: string;
  challenge: Challenge;
  elo: number;
  honor: number;
  accuracy: number;
  walletBalance: number;
  rooms: RoomSeat[];
  publicRoomsCount?: number;
  blueprints: BlueprintItem[];
  reviews: ReviewSubmission[];
  invites: RoomInvite[];
  auditEntries: AuditEntry[];
  onNavigateTab: (tab: NavTab) => void;
  onOpenNewChallenge: () => void;
}

function formatTimer(seconds: number): string {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  theme,
  glassStyle,
  tierLabel,
  challenge,
  elo,
  honor,
  accuracy,
  walletBalance,
  rooms,
  publicRoomsCount = 0,
  blueprints,
  reviews,
  invites,
  auditEntries,
  onNavigateTab,
  onOpenNewChallenge,
}) => {
  const progressPct = Math.min(
    100,
    Math.round((challenge.elapsedSeconds / Math.max(1, challenge.targetSeconds)) * 100)
  );
  const pendingInvitesCount = invites.filter((i) => i.status === 'pending').length;
  const pendingReviewsCount = reviews.filter((r) => r.status === 'pending').length;
  const featuredRooms = rooms.slice(0, 3);
  const latestAudit = auditEntries[0];

  const cardNavItems = useMemo<CardNavItem[]>(
    () => [
      {
        label: 'Compete',
        description: 'Live chronograph sprints and curated execution blueprints.',
        bgColor: theme === 'dark' ? '#241F1A' : '#FFEDE3',
        textColor: theme === 'dark' ? '#FFEDE3' : '#2F1500',
        links: [
          { label: 'Arena Sprint', id: 'Arena' },
          { label: 'Blueprints', id: 'Blueprints' },
        ],
      },
      {
        label: 'Arena Floor',
        description: 'Private Elo rooms, duels, and peer checkpoint verification.',
        links: [
          { label: 'Live Rooms', id: 'Rooms' },
          { label: 'Peer Review', id: 'Review' },
        ],
      },
      {
        label: 'Vault & Passes',
        description: 'Room ticket invites, escrow ledger, and competitor profile.',
        links: [
          { label: `Room Invites (${pendingInvitesCount})`, id: 'Notifications' },
          { label: 'Escrow Audit', id: 'Audit' },
          { label: 'Profile', id: 'Profile' },
        ],
      },
    ],
    [pendingInvitesCount, theme]
  );

  return (
    <section className="flex flex-col gap-gutter-md lg:gap-gutter-lg">
      {/* Compact CardNav quick launcher */}
      <div className="relative z-20">
        <CardNav
          theme={theme}
          surface={glassStyle === 'matte' ? 'solid' : 'glass'}
          maxWidth={1280}
          cardHeight={152}
          intro={false}
          logo={
            <span className="inline-flex items-center gap-2 font-headline text-title-sm tracking-tight">
              <span className="w-2 h-2 rounded-full bg-burnished-amber" aria-hidden="true" />
              <span>Command Overview</span>
            </span>
          }
          logoAlt="Command Overview"
          onLogoClick={() => onNavigateTab('Arena')}
          items={cardNavItems}
          cta={{
            label: '+ New Sprint',
            onClick: onOpenNewChallenge,
          }}
          onLinkClick={(link) => {
            if (link.id) {
              onNavigateTab(link.id as NavTab);
            }
          }}
        />
      </div>

      {/* Minimal 4-stat strip — every stat jumps to its tab */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm lg:gap-gutter-md">
        <button
          type="button"
          data-glass-surface="card"
          onClick={() => onNavigateTab('Profile')}
          className="group text-left rounded-lg bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 backdrop-blur-sm border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md hover:border-burnished-amber/70 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              ELO Rating
            </span>
            <SketchIcon
              name="arrow_outward"
              className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant group-hover:text-burnished-amber transition-colors"
            />
          </div>
          <p className="mt-2 font-mono text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {elo}
          </p>
          <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {tierLabel}
          </p>
        </button>

        <button
          type="button"
          data-glass-surface="card"
          onClick={() => onNavigateTab('Profile')}
          className="group text-left rounded-lg bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 backdrop-blur-sm border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md hover:border-burnished-amber/70 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Honor
            </span>
            <SketchIcon
              name="arrow_outward"
              className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant group-hover:text-burnished-amber transition-colors"
            />
          </div>
          <p className="mt-2 font-mono text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {honor}
            <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">/100</span>
          </p>
          <p className="mt-0.5 font-body text-body-sm text-success">
            {accuracy}% EXIF accuracy
          </p>
        </button>

        <button
          type="button"
          data-glass-surface="card"
          onClick={() => onNavigateTab('Audit')}
          className="group text-left rounded-lg bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 backdrop-blur-sm border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md hover:border-burnished-amber/70 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Wallet
            </span>
            <SketchIcon
              name="arrow_outward"
              className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant group-hover:text-burnished-amber transition-colors"
            />
          </div>
          <p className="mt-2 font-mono text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            ₹{walletBalance.toLocaleString('en-IN')}
          </p>
          <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {challenge.stakeLocked ? `₹${challenge.stakeAmount} locked` : 'No active lock'}
          </p>
        </button>

        <button
          type="button"
          data-glass-surface="card"
          onClick={() => onNavigateTab('Notifications')}
          className="group text-left rounded-lg bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 backdrop-blur-sm border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md hover:border-burnished-amber/70 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Room Invites
            </span>
            <SketchIcon
              name="arrow_outward"
              className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant group-hover:text-burnished-amber transition-colors"
            />
          </div>
          <p className="mt-2 font-mono text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {pendingInvitesCount}
          </p>
          <p className="mt-0.5 font-body text-body-sm text-burnished-amber dark:text-dark-primary">
            {pendingInvitesCount > 0 ? 'Tickets waiting to tear' : 'All invites handled'}
          </p>
        </button>
      </div>

      {/* Main minimal two-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
        {/* Left: Active Sprint + Quick Modules */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-md">
          <button
            type="button"
            data-glass-surface="card"
            onClick={() => onNavigateTab('Arena')}
            className="group text-left w-full rounded-xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-sm border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg hover:border-burnished-amber/70 transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="inline-flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    challenge.isRunning ? 'bg-success' : 'bg-burnished-amber'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Active Sprint • {challenge.ratingTier}
                </span>
              </div>
              <span
                className="font-mono text-mono-sm text-burnished-amber dark:text-dark-primary inline-flex items-center gap-1"
                aria-label="Open Arena"
                title="Open Arena"
              >
                <span className="hidden sm:inline">Open Arena</span>
                <SketchIcon
                  name="arrow_forward"
                  className="text-[16px] sm:text-[15px] group-hover:translate-x-0.5 transition-transform"
                />
              </span>
            </div>

            <div className="mt-gutter-md flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm">
              <div className="min-w-0">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                  {challenge.title}
                </h2>
                <p className="mt-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {challenge.category} • Stake ₹{challenge.stakeAmount} • {challenge.checkpointsCount} checkpoints
                </p>
              </div>
              <div className="font-mono text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums shrink-0">
                {formatTimer(challenge.elapsedSeconds)}
              </div>
            </div>

            <div className="mt-gutter-md h-1.5 w-full rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
              <div
                className="h-full rounded-full bg-burnished-amber dark:bg-dark-primary transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </button>

          {/* Compact 2-card row: Blueprints + Peer Review */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <button
              type="button"
              data-glass-surface="card"
              onClick={() => onNavigateTab('Blueprints')}
              className="group text-left rounded-xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 backdrop-blur-sm border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md hover:border-burnished-amber/70 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <SketchIcon name="architecture" className="text-[16px]" />
                  Blueprints
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {blueprints.length}
                </span>
              </div>
              <p className="mt-2 font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                {blueprints[0]?.title ?? 'Curated Sprints'}
              </p>
              <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {blueprints[0]?.durationMinutes ?? 90}m • {blueprints[0]?.difficulty ?? 'Extreme'}
              </p>
            </button>

            <button
              type="button"
              data-glass-surface="card"
              onClick={() => onNavigateTab('Review')}
              className="group text-left rounded-xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 backdrop-blur-sm border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md hover:border-burnished-amber/70 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <SketchIcon name="fact_check" className="text-[16px]" />
                  Peer Review
                </span>
                <span className="font-mono text-mono-sm text-burnished-amber dark:text-dark-primary">
                  {pendingReviewsCount} pending
                </span>
              </div>
              <p className="mt-2 font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                {reviews[0]?.challengeTitle ?? 'EXIF Proof Queue'}
              </p>
              <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Verify peer checkpoints for +1 Honor
              </p>
            </button>
          </div>
        </div>

        {/* Right: Few Rooms + Latest Audit */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-md">
          <div
            data-glass-surface="card"
            className="rounded-xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-sm border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
          >
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Arena Rooms {publicRoomsCount > 0 ? `• ${publicRoomsCount} Public` : ''}
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab('Rooms')}
                aria-label={rooms.length > 0 ? `View all ${rooms.length} seats` : 'Open Rooms'}
                title={rooms.length > 0 ? `View all ${rooms.length}` : 'Open Rooms'}
                className="inline-flex items-center gap-1 font-mono text-mono-sm text-burnished-amber dark:text-dark-primary hover:underline cursor-pointer"
              >
                <span className="hidden sm:inline">
                  {rooms.length > 0 ? `View all ${rooms.length}` : 'Explore Rooms'}
                </span>
                <SketchIcon name="arrow_forward" className="text-[16px] sm:hidden" />
              </button>
            </div>

            {featuredRooms.length === 0 ? (
              <p className="py-3 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No active room seats occupied yet. Create a room or search {publicRoomsCount > 0 ? `${publicRoomsCount} public cohorts` : 'public rooms'} to join.
              </p>
            ) : (
              <div className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
                {featuredRooms.map((seat) => (
                  <button
                    key={seat.seatNumber}
                    type="button"
                    onClick={() => onNavigateTab('Rooms')}
                    className="py-2.5 flex items-center justify-between gap-gutter-sm text-left hover:opacity-90 transition-opacity cursor-pointer group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          #{seat.seatNumber}
                        </span>
                        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface group-hover:text-burnished-amber dark:group-hover:text-dark-primary transition-colors">
                          {seat.handle}
                        </span>
                      </div>
                      <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate mt-0.5">
                        {seat.activeChallenge}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        ₹{seat.stake}
                      </span>
                      <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {seat.elo} ELO
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {latestAudit && (
            <button
              type="button"
              data-glass-surface="card"
              onClick={() => onNavigateTab('Audit')}
              className="group text-left rounded-xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 backdrop-blur-sm border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md hover:border-burnished-amber/70 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Latest Audit
                </span>
                <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {latestAudit.timestampUtc}
                </span>
              </div>
              <p className="mt-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface line-clamp-1">
                {latestAudit.summary}
              </p>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
