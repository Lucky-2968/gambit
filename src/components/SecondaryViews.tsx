import React, { useState } from 'react';
import {
  AuditEntry,
  BlueprintItem,
  ReviewSubmission,
  RoomSeat,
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
  const [filter, setFilter] = useState<'All' | 'Hard' | 'Extreme' | 'Mythic'>('All');

  const filtered = blueprints.filter((bp) =>
    filter === 'All' ? true : bp.difficulty === filter
  );

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Verified Sprint Specifications • EXIF + UTC Locked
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
          return (
            <article
              key={bp.id}
              className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm dark:shadow-none flex flex-col justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-mono text-mono-sm text-burnished-amber tabular-nums">
                    {bp.eloRequirement} ELO • {bp.difficulty}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {bp.durationMinutes}m • ₹{bp.defaultStake}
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
  currentUsername: string;
  seats: RoomSeat[];
  onChallengeCompetitor: (seat: RoomSeat) => void;
}

export const RoomsView: React.FC<RoomsViewProps> = ({
  currentUsername,
  seats,
  onChallengeCompetitor,
}) => {
  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Track 2 Private Elo Rooms • Seat-Capped Cohorts
          </span>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Active Arena Rooms
          </h1>
        </div>
        <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
          {seats.length}/10 Seats Occupied
        </span>
      </section>

      <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant shadow-sm dark:shadow-none overflow-hidden">
        {seats.length === 0 ? (
          <div className="p-gutter-xl text-center flex flex-col items-center gap-2">
            <SketchIcon
              name="groups"
              className="text-headline-lg text-light-on-surface-variant dark:text-dark-on-surface-variant"
            />
            <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
              No active room cohorts right now
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
              Room seats populate when you accept an invite pass or launch a sprint in a private Elo room.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
                  <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Seat
                  </th>
                  <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Competitor
                  </th>
                  <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Active Challenge
                  </th>
                  <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase text-right">
                    ELO / Honor
                  </th>
                  <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase text-right">
                    Stake
                  </th>
                  <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {seats.map((seat) => {
                  const isSelf = seat.handle === `@${currentUsername}`;
                  return (
                    <tr
                      key={seat.seatNumber}
                      className="hover:bg-light-surface-container-low/70 dark:hover:bg-dark-surface-container/60 transition-colors"
                    >
                      <td className="py-gutter-md px-gutter-md font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums whitespace-nowrap">
                        #{seat.seatNumber}/10
                      </td>
                      <td className="py-gutter-md px-gutter-md">
                        <div className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                          {seat.name}
                        </div>
                        <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {seat.handle} • {seat.status}
                        </div>
                      </td>
                      <td className="py-gutter-md px-gutter-md font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                        {seat.activeChallenge}
                      </td>
                      <td className="py-gutter-md px-gutter-md font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums text-right whitespace-nowrap">
                        {seat.elo} • {seat.honor}
                      </td>
                      <td className="py-gutter-md px-gutter-md font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums text-right whitespace-nowrap">
                        ₹{seat.stake}
                      </td>
                      <td className="py-gutter-md px-gutter-md text-right whitespace-nowrap">
                        {isSelf ? (
                          <span className="font-label text-label-md text-success">
                            Your Seat
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onChallengeCompetitor(seat)}
                            aria-label={`Duel ${seat.name}`}
                            title="Duel Seat"
                            className="w-9 h-9 sm:w-auto sm:h-auto sm:px-gutter-md sm:py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center gap-1.5 font-label text-label-md hover:bg-light-primary-container dark:hover:bg-dark-primary-container transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <SketchIcon name="bolt" className="text-[18px] sm:text-[16px]" />
                            <span className="hidden sm:inline">Duel Seat</span>
                          </button>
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
            Track 1 EXIF + UTC Cryptographic Proof Queue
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
  walletBalance: number;
  escrowLocked: number;
  onAddVaultFunds: (amount: number) => void;
}

export const AuditView: React.FC<AuditViewProps> = ({
  entries,
  walletBalance,
  escrowLocked,
  onAddVaultFunds,
}) => {
  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Personal Savings Vault &amp; Standing Ledger
          </span>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Vault &amp; Honor Audit
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md font-mono text-mono-md tabular-nums">
          <span className="text-light-on-surface dark:text-dark-on-surface">
            Vault: ₹{walletBalance.toLocaleString('en-IN')}
          </span>
          <span className="text-burnished-amber">
            Escrow Locked: ₹{escrowLocked.toLocaleString('en-IN')}
          </span>
          <button
            type="button"
            onClick={() => onAddVaultFunds(500)}
            aria-label="Add ₹500 to Vault"
            title="Add ₹500 to Vault"
            className="w-10 h-10 sm:w-auto sm:h-auto sm:px-gutter-md sm:py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center gap-1.5 font-label text-label-sm hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
          >
            <SketchIcon name="add_card" className="text-[18px]" />
            <span className="hidden sm:inline">+ Add ₹500 to Vault</span>
          </button>
        </div>
      </section>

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
              Your starting vault balance is ₹0. Checkpoint proofs, forfeits, and stake locks will be logged here as you compete.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
                  <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Timestamp
                  </th>
                  <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Event
                  </th>
                  <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase">
                    Summary
                  </th>
                  <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase text-right">
                    Vault
                  </th>
                  <th className="py-gutter-sm px-gutter-md font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant uppercase text-right">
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
                      <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {entry.txHash}
                      </div>
                    </td>
                    <td
                      className={`py-gutter-md px-gutter-md font-mono text-mono-md tabular-nums text-right whitespace-nowrap ${
                        entry.amountDelta > 0
                          ? 'text-success'
                          : entry.amountDelta < 0
                          ? 'text-terracotta'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {entry.amountDelta > 0
                        ? `+₹${entry.amountDelta}`
                        : entry.amountDelta < 0
                        ? `-₹${Math.abs(entry.amountDelta)}`
                        : '₹0'}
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
