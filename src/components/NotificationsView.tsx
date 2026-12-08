import React, { useMemo, useState } from 'react';
import { AuditEntry, FeedItem, RoomInvite, ThemeMode, FriendshipRecord } from '../types';
import Shredder from './reactbits/Shredder';
import StatusMark from './reactbits/StatusMark';
import TearTicket from './reactbits/TearTicket';
import { SketchIcon } from './SketchIcon';

interface NotificationsViewProps {
  theme: ThemeMode;
  invites: RoomInvite[];
  feed: FeedItem[];
  auditEntries: AuditEntry[];
  friendships: FriendshipRecord[];
  onAcceptInvite: (invite: RoomInvite) => void;
  onDismissInvite: (invite: RoomInvite) => void;
  onLaunchAcceptedInvite: (invite: RoomInvite) => void;
  onRestoreInvites: () => void;
  onAcceptFriendship: (friendship: FriendshipRecord) => void;
  onDeclineFriendship: (friendshipId: string) => void;
}

function buildTicketArtwork(tone: RoomInvite['accentTone'], theme: ThemeMode): string {
  const isDark = theme === 'dark';
  const palette =
    tone === 'terracotta'
      ? { a: '#C25934', b: '#FFB59D', c: isDark ? '#271711' : '#F3DFD7' }
      : tone === 'emerald'
        ? { a: '#15803D', b: '#86EFAC', c: isDark ? '#122217' : '#DCF0E3' }
        : { a: '#D97706', b: '#FFB77D', c: isDark ? '#261C12' : '#F7E7D5' };

  const bg = isDark ? '#171614' : '#ECE4D8';
  const line = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(28,25,23,0.14)';

  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 380' width='640' height='380'>
    <defs>
      <radialGradient id='glow' cx='72%' cy='28%' r='70%'>
        <stop offset='0%' stop-color='${palette.a}' stop-opacity='${isDark ? '0.62' : '0.38'}'/>
        <stop offset='55%' stop-color='${palette.c}' stop-opacity='0.88'/>
        <stop offset='100%' stop-color='${bg}' stop-opacity='1'/>
      </radialGradient>
      <linearGradient id='beam' x1='0%' y1='0%' x2='100%' y2='100%'>
        <stop offset='0%' stop-color='${palette.b}' stop-opacity='0.45'/>
        <stop offset='100%' stop-color='${palette.a}' stop-opacity='0.05'/>
      </linearGradient>
    </defs>
    <rect width='640' height='380' fill='url(#glow)'/>
    <g fill='none' stroke='${line}' stroke-width='1.5'>
      <circle cx='460' cy='116' r='138'/>
      <circle cx='460' cy='116' r='102' stroke-dasharray='5 9'/>
      <circle cx='460' cy='116' r='64'/>
      <line x1='0' y1='116' x2='640' y2='116' opacity='0.5'/>
      <line x1='460' y1='0' x2='460' y2='380' opacity='0.5'/>
    </g>
    <polygon points='460,36 530,76 530,156 460,196 390,156 390,76' fill='url(#beam)' stroke='${palette.b}' stroke-opacity='0.55' stroke-width='2'/>
    <g stroke='${palette.a}' stroke-opacity='0.35' stroke-width='1.2'>
      <path d='M36 48 L196 48 L224 76 L224 148'/>
      <path d='M36 68 L174 68 L198 92'/>
    </g>
    <circle cx='460' cy='116' r='14' fill='${palette.b}' fill-opacity='0.88'/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  theme,
  invites,
  feed,
  auditEntries,
  friendships,
  onAcceptInvite,
  onDismissInvite,
  onLaunchAcceptedInvite,
  onRestoreInvites,
  onAcceptFriendship,
  onDeclineFriendship,
}) => {
  const [subTab, setSubTab] = useState<'invites' | 'alerts' | 'friendships'>(
    'invites'
  );
  const [selectedId, setSelectedId] = useState<string | null>(invites[0]?.id ?? null);

  const pendingInvites = useMemo(
    () => invites.filter((inv) => inv.status === 'pending'),
    [invites]
  );
  const resolvedInvites = useMemo(
    () => invites.filter((inv) => inv.status !== 'pending'),
    [invites]
  );

  // Friendships sub-tab state
  const [pendingFriendships, setPendingFriendships] = useState<FriendshipRecord[]>(() =>
    friendships.filter((f) => f.status === 'pending')
  );
  const acceptedFriendships = useMemo(
    () => friendships.filter((f) => f.status === 'accepted'),
    [friendships]
  );

  // Pick the active ticket to display on the TearTicket stage:
  // If user selected one (even if just accepted), keep showing it unless it was dismissed.
  const activeTicket = useMemo(() => {
    const selected = invites.find((inv) => inv.id === selectedId && inv.status !== 'dismissed');
    if (selected) return selected;
    return pendingInvites[0] ?? resolvedInvites.find((inv) => inv.status === 'accepted') ?? null;
  }, [invites, pendingInvites, resolvedInvites, selectedId]);

  const ticketArt = useMemo(
    () => (activeTicket ? buildTicketArtwork(activeTicket.accentTone, theme) : ''),
    [activeTicket, theme]
  );

  const isDark = theme === 'dark';
  const ticketBg = isDark ? '#20201D' : '#FFFFFF';
  const stubBg = isDark ? '#2A2823' : '#F6F3EE';
  const ticketInk = isDark ? '#E5E2DD' : '#1C1917';
  const ticketBorder = isDark ? 'rgba(255, 183, 125, 0.24)' : 'rgba(141, 75, 0, 0.22)';
  const slitColor = isDark ? '#4B4843' : '#887364';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header & Sub-tab Switcher */}
      <section className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <span className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm tabular-nums">
              {pendingInvites.length} PENDING PASSES
            </span>
            <span className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm md:text-label-md">
              Tear to Accept • Shred to Dismiss
            </span>
          </div>
          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Notifications &amp; Room Tickets
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Notification sections"
          className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'invites'}
            aria-label={`Room Tickets (${pendingInvites.length})`}
            title={`Room Tickets (${pendingInvites.length})`}
            onClick={() => setSubTab('invites')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-gutter-md py-1.5 sm:py-1 rounded-full font-label text-label-md whitespace-nowrap transition-colors cursor-pointer ${
              subTab === 'invites'
                ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <SketchIcon name="confirmation_number" className="text-title-sm" />
            <span className="sm:hidden font-mono text-[11px] tabular-nums">
              {pendingInvites.length}
            </span>
            <span className="hidden sm:inline">Room Tickets ({pendingInvites.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'alerts'}
            aria-label="Alerts and Activity"
            title="Alerts & Activity"
            onClick={() => setSubTab('alerts')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-gutter-md py-1.5 sm:py-1 rounded-full font-label text-label-md whitespace-nowrap transition-colors cursor-pointer ${
              subTab === 'alerts'
                ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <SketchIcon name="notifications" className="text-title-sm" />
            <span className="hidden sm:inline">Alerts &amp; Activity</span>
          </button>
        </div>
      </section>

      {subTab === 'invites' ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
            {/* Left: Interactive TearTicket Acceptance Stage */}
            <article className="lg:col-span-7 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md md:p-gutter-lg shadow-sm dark:shadow-none flex flex-col justify-between gap-gutter-md overflow-hidden">
              <header className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    Room Invite Pass
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Grab and pull the perforated stub on the right to tear and accept this arena seat.
                  </p>
                </div>
                {activeTicket && (
                  <span className="font-mono text-mono-sm text-burnished-amber tabular-nums">
                    {activeTicket.ticketNo}
                  </span>
                )}
              </header>

              {activeTicket ? (
                <div className="flex flex-col items-center justify-center py-gutter-md md:py-gutter-lg gap-gutter-lg flex-1">
                  <TearTicket
                    key={activeTicket.id}
                    image={ticketArt}
                    imageAlt={`${activeTicket.roomName} arena invite artwork`}
                    torn={activeTicket.status === 'accepted'}
                    onTear={() => onAcceptInvite(activeTicket)}
                    orientation="horizontal"
                    scrim={true}
                    imageRadius={8}
                    width={460}
                    height={240}
                    stubSize={148}
                    radius={16}
                    holes={11}
                    holeSize={6}
                    notch={4}
                    roughness={0.4}
                    tearAngle={28}
                    stretch={28}
                    resistance={0.42}
                    rotate={1.5}
                    tilt={true}
                    tiltMax={7}
                    tiltReach={240}
                    parallax={5}
                    perspective={1000}
                    background={ticketBg}
                    stubBackground={stubBg}
                    color={ticketInk}
                    border={true}
                    borderColor={ticketBorder}
                    borderWidth={1.25}
                    recenter={true}
                    ariaLabel={`Tear stub to accept ${activeTicket.challengeTitle} room invite`}
                    stub={
                      <div className="h-full w-full p-3.5 flex flex-col justify-between text-left">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-burnished-amber">
                            {activeTicket.seatLabel}
                          </span>
                          <SketchIcon
                            name="drag_indicator"
                            className="text-title-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          />
                        </div>

                        <div className="flex flex-col gap-0.5">
                          <span className="font-headline text-title-md leading-tight">
                            Admit One
                          </span>
                          <span className="font-mono text-[11px] opacity-75 tabular-nums">
                            ₹{activeTicket.stakeAmount} • {activeTicket.durationMinutes}m
                          </span>
                          <span className="font-body text-[11px] text-burnished-amber mt-1">
                            Pull stub to accept →
                          </span>
                        </div>

                        <div className="pt-2 border-t border-current/15 flex flex-col gap-0.5">
                          <span className="font-mono text-[10px] opacity-65 tabular-nums">
                            {activeTicket.ticketNo}
                          </span>
                          <span className="font-mono text-[10px] opacity-60">
                            {activeTicket.hostHandle}
                          </span>
                        </div>
                      </div>
                    }
                  >
                    <div className="h-full w-full p-5 flex flex-col justify-between text-left">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-burnished-amber/20 text-burnished-amber font-mono text-[10px] uppercase tracking-wider">
                          {activeTicket.difficulty} • {activeTicket.eloFloor}+ ELO
                        </span>
                        <span className="font-mono text-[10px] opacity-75">
                          {activeTicket.expiresLabel}
                        </span>
                      </div>

                      <div className="flex flex-col gap-1">
                        <span className="font-mono text-[10px] uppercase tracking-widest opacity-75">
                          {activeTicket.roomName}
                        </span>
                        <h3 className="font-headline text-headline-md leading-tight">
                          {activeTicket.challengeTitle}
                        </h3>
                        <p className="font-body text-body-sm opacity-80">
                          Invited by {activeTicket.hostName} ({activeTicket.hostHandle})
                        </p>
                      </div>
                    </div>
                  </TearTicket>

                  {/* Status Bar under Ticket */}
                  <div className="w-full rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
                    {activeTicket.status === 'accepted' ? (
                      <>
                        <StatusMark
                          status="done"
                          label={`Accepted • ${activeTicket.seatLabel} Confirmed`}
                          doneColor="#15803D"
                          size={18}
                          fontSize={13}
                          strike={false}
                        />
                        <div className="flex items-center gap-gutter-xs">
                          {pendingInvites.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedId(pendingInvites[0].id)}
                              aria-label="Next Invite"
                              title="Next Invite"
                              className="w-9 h-9 sm:w-auto sm:h-auto sm:px-gutter-sm sm:py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant inline-flex items-center justify-center gap-1 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
                            >
                              <SketchIcon name="skip_next" className="text-[16px]" />
                              <span className="hidden sm:inline">Next Invite</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onLaunchAcceptedInvite(activeTicket)}
                            aria-label="Launch in Arena"
                            title="Launch in Arena"
                            className="w-9 h-9 sm:w-auto sm:h-auto sm:px-gutter-md sm:py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center gap-1 font-label text-label-sm hover:opacity-95 transition-opacity cursor-pointer"
                          >
                            <SketchIcon name="play_arrow" className="text-[16px]" />
                            <span className="hidden sm:inline">Launch in Arena</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <StatusMark
                          status="pending"
                          label="Awaiting Stub Tear — Pull right stub or press Enter"
                          color={isDark ? '#FFB77D' : '#8D4B00'}
                          size={18}
                          fontSize={13}
                          strike={false}
                        />
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          ₹{activeTicket.stakeAmount} Escrow
                        </span>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-gutter-xl gap-gutter-sm">
                  <SketchIcon
                    name="confirmation_number"
                    className="text-display-lg text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  />
                  <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    No Pending Room Passes
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-sm">
                    Your ticket tray is clean. When a competitor invites you to a private room, it will appear here to tear or shred.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreInvites();
                      setSelectedId('inv-sys-01');
                    }}
                    aria-label="Preview Sample Ticket"
                    title="Preview Sample Ticket"
                    className="mt-2 w-11 h-11 sm:w-auto sm:h-auto sm:px-gutter-lg sm:py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center gap-1.5 font-label text-label-md hover:opacity-95 cursor-pointer"
                  >
                    <SketchIcon name="confirmation_number" className="text-[18px]" />
                    <span className="hidden sm:inline">Preview Sample Ticket</span>
                  </button>
                </div>
              )}
            </article>

            {/* Right: Shredder Dismiss Tray */}
            <article className="lg:col-span-5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md md:p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-sm">
              <header className="flex items-center justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    Dismiss Shredder
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Click a pass to inspect &amp; tear, or drag it down into the slit to shred.
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {pendingInvites.length} Queued
                </span>
              </header>

              <div className="flex-1 flex flex-col items-center justify-center relative">
                {pendingInvites.length > 0 ? (
                  <>
                    <Shredder<RoomInvite>
                      items={pendingInvites}
                      width={380}
                      height={410}
                      inset={8}
                      gap={10}
                      fallHeight={125}
                      feedSpeed={185}
                      bite={18}
                      stripWidth={10}
                      curl={1}
                      slitColor={slitColor}
                      color={ticketInk}
                      onSelect={(item) => setSelectedId(item.id)}
                      onShred={(item) => {
                        onDismissInvite(item);
                        if (selectedId === item.id) {
                          const next = pendingInvites.find((inv) => inv.id !== item.id);
                          setSelectedId(next?.id ?? null);
                        }
                      }}
                      renderItem={(item) => {
                        const isSelected = activeTicket?.id === item.id;
                        return (
                          <div
                            className={`w-full rounded-md px-3.5 py-3 border transition-colors flex items-center justify-between gap-3 ${
                              isSelected
                                ? 'bg-light-primary-container/65 dark:bg-dark-primary-container/55 border-burnished-amber'
                                : 'bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant'
                            }`}
                          >
                            <div className="min-w-0 flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5 font-mono text-[11px] text-burnished-amber tabular-nums">
                                <span>{item.seatLabel}</span>
                                <span>•</span>
                                <span>{item.hostHandle}</span>
                              </div>
                              <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                                {item.challengeTitle}
                              </p>
                              <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                ₹{item.stakeAmount} • {item.durationMinutes}m • {item.difficulty}
                              </span>
                            </div>
                            <SketchIcon
                              name="south"
                              className="text-title-md text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                            />
                          </div>
                        );
                      }}
                    />
                    <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant -mt-6 pointer-events-none">
                      ▲ Drag slip down into shredder slit to dismiss ▲
                    </span>
                  </>
                ) : (
                  <div className="py-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                    <SketchIcon
                      name="delete_sweep"
                      className="text-headline-lg text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    />
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Shredder tray is clear — no pending room passes left.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onRestoreInvites();
                        setSelectedId('inv-sys-01');
                      }}
                      aria-label="Preview Sample Ticket"
                      title="Preview Sample Ticket"
                      className="w-10 h-10 sm:w-auto sm:h-auto sm:px-gutter-md sm:py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant inline-flex items-center justify-center gap-1.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
                    >
                      <SketchIcon name="confirmation_number" className="text-[16px]" />
                      <span className="hidden sm:inline">Preview Sample Ticket</span>
                    </button>
                  </div>
                )}
              </div>
            </article>
          </div>

          {/* Resolved Invites History Strip */}
          {resolvedInvites.length > 0 && (
            <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md md:p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Handled Room Tickets
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreInvites();
                    setSelectedId('inv-sys-01');
                  }}
                  aria-label="Reset Invites"
                  title="Reset Invites"
                  className="inline-flex items-center gap-1 font-label text-label-sm text-burnished-amber hover:underline cursor-pointer"
                >
                  <SketchIcon name="restart_alt" className="text-[16px]" />
                  <span className="hidden sm:inline">Reset Invites</span>
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-sm">
                {resolvedInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm flex items-center justify-between gap-gutter-sm"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <StatusMark
                        status={inv.status === 'accepted' ? 'done' : 'cancelled'}
                        doneColor="#15803D"
                        color="#C25934"
                        size={17}
                        strike={false}
                        className="mt-0.5 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                          {inv.challengeTitle}
                        </p>
                        <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {inv.hostHandle} • {inv.status === 'accepted' ? 'Accepted' : 'Shredded'}
                        </p>
                      </div>
                    </div>
                    {inv.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={() => onLaunchAcceptedInvite(inv)}
                        aria-label={`Enter ${inv.challengeTitle}`}
                        title="Enter Arena"
                        className="shrink-0 w-9 h-9 sm:w-auto sm:h-auto sm:px-gutter-sm sm:py-1 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center gap-1 font-label text-label-sm cursor-pointer"
                      >
                        <SketchIcon name="login" className="text-[16px]" />
                        <span className="hidden sm:inline">Enter</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </article>
          )}
        </>
      ) : (
        /* Alerts & Activity Sub-tab */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Arena Recalibrations &amp; Notices
            </h2>
            <div className="flex flex-col gap-gutter-sm">
              {feed.map((item) => (
                <div
                  key={item.id}
                  className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-start gap-gutter-sm"
                >
                  <StatusMark
                    status={item.status === 'settled' ? 'done' : item.status === 'armed' ? 'running' : 'pending'}
                    color={isDark ? '#FFB77D' : '#8D4B00'}
                    doneColor="#15803D"
                    size={18}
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
              ))}
            </div>
          </article>

          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-sm dark:shadow-none flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Recent Ledger Events
            </h2>
            <div className="flex flex-col gap-gutter-sm">
              {auditEntries.slice(0, 6).map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm flex items-center justify-between gap-gutter-sm"
                >
                  <div className="min-w-0">
                    <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                      {entry.type}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {entry.summary}
                    </p>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                    {entry.timestampUtc.replace('UTC ', '')}
                  </span>
                </div>
              ))}
            </div>
          </article>
        </div>
      )}
      {subTab === 'friendships' && (
        /* Friendships Sub-tab */
        <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-6 md:p-8 shadow-sm dark:shadow-none flex flex-col gap-4">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Friendships
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Manage your friend requests and connections
          </p>

          {/* Incoming Requests */}
          {pendingFriendships.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-title text-title-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Incoming Requests ({pendingFriendships.length})
              </h3>
              {pendingFriendships.map((friendship) => (
                <div
                  key={friendship.id}
                  className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <StatusMark
                      status="pending"
                      color={isDark ? '#FFB77D' : '#8D4B00'}
                      size={16}
                      fontSize={12}
                      className="mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                        {friendship.friend.displayName}
                      </p>
                      <p className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        @{friendship.friend.username} • {friendship.friend.elo} ELO • {friendship.friend.honor}/100 Honor
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAcceptFriendship(friendship)}
                      className="px-4 py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeclineFriendship(friendship.id)}
                      className="px-4 py-2 rounded-full bg-light-terracotta dark:bg-dark-terracotta text-light-on-terracotta dark:text-dark-on-terracotta font-mono text-[11px] hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Friends List */}
          {acceptedFriendships.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-title text-title-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Friends ({acceptedFriendships.length})
              </h3>
              {acceptedFriendships.map((friendship) => (
                <div
                  key={friendship.id}
                  className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <StatusMark
                      status="done"
                      doneColor="#15803D"
                      size={16}
                      fontSize={12}
                      className="mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                        {friendship.friend.displayName}
                      </p>
                      <p className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        @{friendship.friend.username} • {friendship.friend.elo} ELO • {friendship.friend.honor}/100 Honor
                      </p>
                    </div>
                  </div>
                  <p className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                    Friends since {new Date(friendship.createdAt).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          )}

          {pendingFriendships.length === 0 && acceptedFriendships.length === 0 && (
            <div className="py-8 text-center flex flex-col items-center gap-2">
              <SketchIcon
                name="person_add"
                className="text-headline-lg text-light-on-surface-variant dark:text-dark-on-surface-variant"
              />
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No friend requests or friends yet
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
