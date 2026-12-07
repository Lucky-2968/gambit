import { useCallback, useEffect, useRef, useState } from 'react';
import { ArenaView } from './components/ArenaView';
import { AuthPage, RegisteredUserDraft } from './components/AuthPage';
import { BottomDock } from './components/BottomDock';
import { CubesBackground } from './components/CubesBackground';
import { DashboardView } from './components/DashboardView';
import { GlobalEdgeGlow } from './components/GlobalEdgeGlow';
import { Header } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { CheckInModal, NewChallengeModal } from './components/Modals';
import { NotificationsView } from './components/NotificationsView';
import { ProfileView } from './components/ProfileView';
import {
  AuditView,
  BlueprintsView,
  ReviewView,
  RoomsView,
} from './components/SecondaryViews';
import {
  createFreshChallenge,
  deriveTierLabel,
  INITIAL_AUDIT,
  INITIAL_BLUEPRINTS,
  INITIAL_FEED,
  INITIAL_REVIEWS,
  INITIAL_ROOM_SEATS,
  SAMPLE_ROOM_INVITES,
} from './data/initialData';
import {
  AppRoute,
  AuditEntry,
  BlueprintItem,
  Challenge,
  FeedItem,
  GlassStyle,
  NavTab,
  ReviewSubmission,
  RoomInvite,
  RoomSeat,
  ThemeMode,
  UserAccount,
} from './types';
import { supabase } from './lib/supabase';

function formatUtcNow(): string {
  const now = new Date();
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const mm = String(now.getUTCMinutes()).padStart(2, '0');
  const ss = String(now.getUTCSeconds()).padStart(2, '0');
  return `UTC ${hh}:${mm}:${ss}`;
}

const VALID_VIEWS: Record<string, NavTab> = {
  dashboard: 'Dashboard',
  arena: 'Arena',
  blueprints: 'Blueprints',
  rooms: 'Rooms',
  review: 'Review',
  audit: 'Audit',
  notifications: 'Notifications',
  profile: 'Profile',
};

interface ParsedLocation {
  route: AppRoute;
  registered: boolean;
  viewTab: NavTab;
}

function parseLocation(): ParsedLocation {
  if (typeof window === 'undefined') {
    return { route: 'home', registered: false, viewTab: 'Dashboard' };
  }
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const viewKey = (params.get('view') || 'dashboard').toLowerCase();
  const viewTab = VALID_VIEWS[viewKey] ?? 'Dashboard';
  const registered = params.get('registered') === 'true';

  if (path === '/login') {
    return { route: 'login', registered, viewTab };
  }
  if (path === '/register') {
    return { route: 'register', registered: false, viewTab };
  }
  if (path === '/dashboard') {
    return { route: 'dashboard', registered: false, viewTab };
  }
  return { route: 'home', registered: false, viewTab };
}

export default function App() {
  const initialLocation = useRef<ParsedLocation>(parseLocation());
  const [route, setRoute] = useState<AppRoute>(initialLocation.current.route);
  const [registeredBanner, setRegisteredBanner] = useState<boolean>(
    initialLocation.current.registered
  );
  const [activeTab, setActiveTab] = useState<NavTab>(initialLocation.current.viewTab);

  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [glassStyle, setGlassStyle] = useState<GlassStyle>('liquid');

  const [user, setUser] = useState<UserAccount | null>(null);
  const [lastRegisteredDraft, setLastRegisteredDraft] = useState<RegisteredUserDraft | null>(null);

  // Auth state flag to prevent rendering before Supabase validation
  const [authInitialized, setAuthInitialized] = useState(false);

  // On mount: validate Supabase user with getUser() (not just cached getSession())
  useEffect(() => {
    let mounted = true;

    const validateUser = async () => {
      if (!supabase) {
        setAuthInitialized(true);
        return;
      }

      const { data: { user: supabaseUser }, error } = await supabase.auth.getUser();

      if (!mounted) return;

      if (error || !supabaseUser) {
        // No valid user (deleted, expired, or never signed in) - clear any stale state
        await supabase.auth.signOut();
        // Clear any persisted keys
        if (typeof window !== 'undefined') {
          localStorage.removeItem('supabase.auth.token');
          sessionStorage.removeItem('supabase.auth.token');
        }
        setUser(null);
      }
      // If there IS a valid user, they'll be handled by the onAuthStateChange in AuthPage
      // or by the session already being valid - we just don't auto-create anything

      setAuthInitialized(true);
    };

    validateUser();

    return () => {
      mounted = false;
    };
  }, []);

  const [challenge, setChallenge] = useState<Challenge>(() =>
    createFreshChallenge({
      id: 'init',
      displayName: 'Member',
      username: 'member',
      email: '',
      mode: 'guest',
      level: 1,
      exp: 0,
      elo: 1000,
      rp: 0,
      honor: 100,
      accuracy: 100,
      walletBalance: 0,
      tierLabel: deriveTierLabel(1000, 1),
    })
  );
  const [feed, setFeed] = useState<FeedItem[]>(INITIAL_FEED);
  const feedRef = useRef<FeedItem[]>(feed);
  feedRef.current = feed;
  const settledIdsRef = useRef<Set<string>>(new Set());
  const [reviews, setReviews] = useState<ReviewSubmission[]>(INITIAL_REVIEWS);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>(INITIAL_AUDIT);
  const [roomInvites, setRoomInvites] = useState<RoomInvite[]>([]);
  const [roomSeats, setRoomSeats] = useState<RoomSeat[]>(INITIAL_ROOM_SEATS);

  const [elo, setElo] = useState(1000);
  const [honor, setHonor] = useState(100);
  const [accuracy, setAccuracy] = useState(100);
  const [walletBalance, setWalletBalance] = useState(0);
  const [utcClock, setUtcClock] = useState(() => formatUtcNow());

  const [newChallengeOpen, setNewChallengeOpen] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const navigateTo = useCallback((path: string) => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', path);
    }
    const parsed = parseLocation();
    setRoute(parsed.route);
    setRegisteredBanner(parsed.registered);
    if (parsed.route === 'dashboard') {
      setActiveTab(parsed.viewTab);
    }
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Sync browser Back/Forward navigation
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseLocation();
      setRoute(parsed.route);
      setRegisteredBanner(parsed.registered);
      if (parsed.route === 'dashboard') {
        setActiveTab(parsed.viewTab);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Scroll back to top smoothly when switching dashboard tabs
  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab]);

  // Sync `.dark` class and `data-glass` material mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.glass = glassStyle;
  }, [glassStyle]);

  // Live UTC clock + live chronograph tick when running
  useEffect(() => {
    const interval = window.setInterval(() => {
      setUtcClock(formatUtcNow());
      setChallenge((prev) => {
        if (!prev.isRunning || prev.forfeited) return prev;
        const nextElapsed = Math.min(prev.targetSeconds, prev.elapsedSeconds + 1);
        return {
          ...prev,
          elapsedSeconds: nextElapsed,
          isRunning: nextElapsed < prev.targetSeconds,
        };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((current) => (current === msg ? null : current));
    }, 3200);
  }, []);

  const appendAudit = useCallback((entry: Omit<AuditEntry, 'id' | 'timestampUtc' | 'txHash'>) => {
    const hash = `0x4102...${Math.random().toString(16).slice(2, 6).toUpperCase()}`;
    setAuditEntries((prev) => [
      {
        ...entry,
        id: `aud-${Date.now()}`,
        timestampUtc: formatUtcNow(),
        txHash: hash,
      },
      ...prev,
    ]);
  }, []);

  const handleAuthenticate = useCallback(
    (account: UserAccount) => {
      setUser(account);
      setElo(account.elo);
      setHonor(account.honor);
      setAccuracy(account.accuracy);
      setWalletBalance(account.walletBalance);
      setChallenge(createFreshChallenge(account));
      setFeed([]);
      setReviews([]);
      setAuditEntries([
        {
          id: `aud-init-${Date.now()}`,
          timestampUtc: formatUtcNow(),
          type: 'Challenge Start',
          summary: `Fresh account initialized for @${account.username} (Level ${account.level}, ${account.honor} Honor, ₹0 vault)`,
          amountDelta: 0,
          eloDelta: 0,
          honorDelta: 0,
          txHash: '0x0000...INIT',
        },
      ]);
      setRoomInvites([]);
      setRoomSeats([]);
      navigateTo('/dashboard/?view=dashboard');
      showNotice(`Welcome, ${account.displayName}. Fresh Level 1 dashboard ready.`);
    },
    [navigateTo, showNotice]
  );

  const handleSignOut = useCallback(async () => {
    // Clear Supabase session
    if (supabase) {
      await supabase.auth.signOut();
    }
    // Clear local state
    if (typeof window !== 'undefined') {
      localStorage.removeItem('supabase.auth.token');
      sessionStorage.removeItem('supabase.auth.token');
    }
    setUser(null);
    setNewChallengeOpen(false);
    setCheckInOpen(false);
    navigateTo('/');
    showNotice('Signed out cleanly.');
  }, [navigateTo, showNotice]);

  const handleSelectTab = useCallback(
    (tab: NavTab) => {
      setActiveTab(tab);
      if (route === 'dashboard' && typeof window !== 'undefined') {
        window.history.replaceState({}, '', `/dashboard/?view=${tab.toLowerCase()}`);
      }
    },
    [route]
  );

  const handleToggleDialRun = useCallback(() => {
    setChallenge((prev) => ({
      ...prev,
      isRunning: !prev.isRunning,
      forfeited: false,
    }));
  }, []);

  const handleSlingProof = useCallback(() => {
    setChallenge((prev) => ({
      ...prev,
      checkpointsCount: prev.checkpointsCount + 1,
    }));
    setHonor((h) => Math.min(100, h + 1));
    setElo((e) => e + 4);
    setUser((prev) =>
      prev
        ? {
            ...prev,
            exp: prev.exp + 25,
            rp: prev.rp + 10,
            elo: prev.elo + 4,
            tierLabel: deriveTierLabel(prev.elo + 4, prev.level),
          }
        : prev
    );
    appendAudit({
      type: 'Sling Proof',
      summary: `Checkpoint proof logged for ${challenge.title}`,
      amountDelta: 0,
      eloDelta: 4,
      honorDelta: 1,
    });
    showNotice('Proof logged with timestamp lock (+4 ELO, +25 EXP).');
  }, [appendAudit, challenge.title, showNotice]);

  const handleCheckInSubmit = useCallback(
    (note: string) => {
      const nextCount = challenge.checkpointsCount + 1;
      setChallenge((prev) => ({
        ...prev,
        checkpointsCount: nextCount,
        elapsedSeconds: Math.min(prev.targetSeconds, prev.elapsedSeconds + 120),
      }));
      setElo((e) => e + 8);
      setHonor((h) => Math.min(100, h + 1));
      setUser((prev) =>
        prev
          ? {
              ...prev,
              exp: prev.exp + 40,
              rp: prev.rp + 15,
              elo: prev.elo + 8,
              tierLabel: deriveTierLabel(prev.elo + 8, prev.level),
            }
          : prev
      );
      appendAudit({
        type: 'Checkpoint Proof',
        summary: `Checkpoint #${nextCount}: ${note}`,
        amountDelta: 0,
        eloDelta: 8,
        honorDelta: 1,
      });
      showNotice(`Checkpoint #${nextCount} verified and logged to Audit.`);
    },
    [appendAudit, challenge.checkpointsCount, showNotice]
  );

  const handleForfeit = useCallback(() => {
    setChallenge((prev) => ({
      ...prev,
      elapsedSeconds: 0,
      checkpointsCount: 0,
      isRunning: false,
      forfeited: true,
      stakeLocked: false,
    }));
    setHonor((h) => Math.max(0, h - 3));
    setAccuracy((a) => Math.max(0, a - 4));
    setElo((e) => Math.max(800, e - 15));
    appendAudit({
      type: 'Forfeit',
      summary: `Forfeited sprint (timer reset to 00:00): ${challenge.title}`,
      amountDelta: challenge.stakeLocked ? -challenge.stakeAmount : 0,
      eloDelta: -15,
      honorDelta: -3,
    });
    showNotice('Sprint forfeited — timer reset to 00:00.');
  }, [appendAudit, challenge.stakeAmount, challenge.stakeLocked, challenge.title, showNotice]);

  const handleChangeStakeAmount = useCallback((nextAmount: number) => {
    setChallenge((prev) => (prev.stakeLocked ? prev : { ...prev, stakeAmount: nextAmount }));
  }, []);

  const handleToggleStake = useCallback(
    (nextLocked: boolean) => {
      if (nextLocked === challenge.stakeLocked) return;
      if (nextLocked && walletBalance < challenge.stakeAmount) {
        showNotice('Vault balance is ₹0 or below stake — add funds in Audit to lock a stake.');
        return;
      }
      setChallenge((prev) => ({ ...prev, stakeLocked: nextLocked }));
      setWalletBalance((bal) =>
        nextLocked ? bal - challenge.stakeAmount : bal + challenge.stakeAmount
      );
      appendAudit({
        type: 'Escrow Lock',
        summary: nextLocked
          ? `Locked ₹${challenge.stakeAmount} stake for ${challenge.title}`
          : `Released ₹${challenge.stakeAmount} stake back to vault`,
        amountDelta: nextLocked ? -challenge.stakeAmount : challenge.stakeAmount,
        eloDelta: 0,
        honorDelta: 0,
      });
      showNotice(
        nextLocked
          ? `₹${challenge.stakeAmount} stake locked for sprint.`
          : `₹${challenge.stakeAmount} released back to your vault.`
      );
    },
    [appendAudit, challenge.stakeAmount, challenge.stakeLocked, challenge.title, showNotice, walletBalance]
  );

  const handleAddVaultFunds = useCallback(
    (amount: number) => {
      setWalletBalance((b) => b + amount);
      appendAudit({
        type: 'Escrow Lock',
        summary: `Added ₹${amount} to personal savings vault`,
        amountDelta: amount,
        eloDelta: 0,
        honorDelta: 0,
      });
      showNotice(`Added ₹${amount} to personal vault.`);
    },
    [appendAudit, showNotice]
  );

  const handleFeedArm = useCallback((id: string) => {
    settledIdsRef.current.delete(id);
    setFeed((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'armed' } : item))
    );
  }, []);

  const handleFeedUndo = useCallback((id: string) => {
    settledIdsRef.current.delete(id);
    setFeed((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'idle' } : item))
    );
  }, []);

  const handleFeedSettle = useCallback(
    (id: string) => {
      if (settledIdsRef.current.has(id)) return;
      const target = feedRef.current.find((f) => f.id === id);
      if (!target || target.status !== 'armed') return;
      settledIdsRef.current.add(id);
      setFeed((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: 'settled' } : item))
      );
      appendAudit({
        type: 'Feed Action',
        summary: `${target.title} marked ${target.settledLabel.toLowerCase()}`,
        amountDelta: 0,
        eloDelta: 0,
        honorDelta: 0,
      });
    },
    [appendAudit]
  );

  const handleCreateChallenge = useCallback(
    (data: {
      title: string;
      category: string;
      durationMinutes: number;
      stakeAmount: number;
      difficulty: 'Hard' | 'Extreme' | 'Mythic';
    }) => {
      const ratingPrefix =
        data.difficulty === 'Mythic' ? '2100' : data.difficulty === 'Extreme' ? '1850' : '1400';
      setChallenge({
        id: `chal-${Date.now()}`,
        title: data.title,
        category: data.category,
        ratingTier: `${ratingPrefix} · ${data.difficulty}`,
        difficulty: data.difficulty,
        levelBadge: user ? `Level ${user.level} · ${user.exp} EXP` : 'Level 1 · 0 EXP',
        targetSeconds: data.durationMinutes * 60,
        elapsedSeconds: 0,
        ghostPacePercent: 75,
        stakeAmount: data.stakeAmount,
        stakeLocked: false,
        isRunning: true,
        forfeited: false,
        checkpointsCount: 0,
      });
      appendAudit({
        type: 'Challenge Start',
        summary: `Started sprint: ${data.title} (${data.durationMinutes}m · ₹${data.stakeAmount})`,
        amountDelta: 0,
        eloDelta: 0,
        honorDelta: 0,
      });
      handleSelectTab('Arena');
      showNotice(`Launched "${data.title}" in Arena.`);
    },
    [appendAudit, handleSelectTab, showNotice, user]
  );

  const handleLaunchBlueprint = useCallback(
    (bp: BlueprintItem) => {
      handleCreateChallenge({
        title: bp.title,
        category: bp.category,
        durationMinutes: bp.durationMinutes,
        stakeAmount: bp.defaultStake,
        difficulty: bp.difficulty === 'Standard' ? 'Hard' : bp.difficulty,
      });
    },
    [handleCreateChallenge]
  );

  const handleChallengeCompetitor = useCallback(
    (seat: RoomSeat) => {
      setFeed((prev) => [
        {
          id: `feed-duel-${Date.now()}`,
          kind: 'challenge',
          icon: 'swords',
          title: `Outgoing Duel to ${seat.handle}`,
          description: `Challenged Seat #${seat.seatNumber}/10 (${seat.activeChallenge}) • ₹${seat.stake}`,
          mobileDescription: `${seat.handle} • Seat #${seat.seatNumber}`,
          tabletDescription: `${seat.handle} • ₹${seat.stake}`,
          idleLabel: 'Withdraw',
          mobileIdleLabel: 'Cancel',
          settledLabel: 'Withdrawn',
          tabletSettledLabel: 'Cancelled',
          status: 'idle',
        },
        ...prev,
      ]);
      handleSelectTab('Arena');
      showNotice(`Duel issued to ${seat.handle} for Seat #${seat.seatNumber}.`);
    },
    [handleSelectTab, showNotice]
  );

  const handleVerifyReview = useCallback(
    (id: string) => {
      setReviews((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: 'verified' } : r))
      );
      setHonor((h) => Math.min(100, h + 1));
      appendAudit({
        type: 'Checkpoint Proof',
        summary: `Peer-verified checkpoint submission (${id})`,
        amountDelta: 0,
        eloDelta: 2,
        honorDelta: 1,
      });
      showNotice('Peer proof verified (+1 Honor).');
    },
    [appendAudit, showNotice]
  );

  const handleFlagReview = useCallback(
    (id: string) => {
      setReviews((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: 'flagged' } : r))
      );
      showNotice('Submission flagged for review.');
    },
    [showNotice]
  );

  const handleAcceptInvite = useCallback(
    (invite: RoomInvite) => {
      setRoomInvites((prev) =>
        prev.map((item) =>
          item.id === invite.id ? { ...item, status: 'accepted' } : item
        )
      );
      appendAudit({
        type: 'Room Invite',
        summary: `Accepted room invite: ${invite.challengeTitle} from ${invite.hostHandle}`,
        amountDelta: 0,
        eloDelta: 0,
        honorDelta: 1,
      });
      setHonor((h) => Math.min(100, h + 1));
      showNotice(`Invite accepted — ${invite.seatLabel} reserved for ${invite.challengeTitle}.`);
    },
    [appendAudit, showNotice]
  );

  const handleDismissInvite = useCallback(
    (invite: RoomInvite) => {
      setRoomInvites((prev) =>
        prev.map((item) =>
          item.id === invite.id ? { ...item, status: 'dismissed' } : item
        )
      );
      appendAudit({
        type: 'Room Invite',
        summary: `Shredded & dismissed invite: ${invite.challengeTitle} (${invite.hostHandle})`,
        amountDelta: 0,
        eloDelta: 0,
        honorDelta: 0,
      });
      showNotice('Invite shredded and dismissed.');
    },
    [appendAudit, showNotice]
  );

  const handleLaunchAcceptedInvite = useCallback(
    (invite: RoomInvite) => {
      handleCreateChallenge({
        title: invite.challengeTitle,
        category: invite.category,
        durationMinutes: invite.durationMinutes,
        stakeAmount: invite.stakeAmount,
        difficulty: invite.difficulty,
      });
    },
    [handleCreateChallenge]
  );

  const handleRestoreInvites = useCallback(() => {
    setRoomInvites(SAMPLE_ROOM_INVITES);
    showNotice('Sample room invite tickets loaded.');
  }, [showNotice]);

  const pendingInvitesCount = roomInvites.filter((i) => i.status === 'pending').length;

  const handleChangeGlassStyle = useCallback(
    (next: GlassStyle) => {
      setGlassStyle(next);
      const label =
        next === 'liquid' ? 'Liquid Glass' : next === 'ice' ? 'Ice Glass' : 'Classic Matte';
      showNotice(`Surface switched to ${label}.`);
    },
    [showNotice]
  );

  // If user tries to access /dashboard before signing in, render /login with calm prompt
  const effectiveRoute: AppRoute =
    !authInitialized ? 'home' : route === 'dashboard' && !user ? 'login' : route;
  const dashboardGateNotice =
    route === 'dashboard' && !user
      ? 'Sign in, register, or enter as a guest to open your arena workspace.'
      : null;

  return (
    <div className="bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body h-dvh w-full relative overflow-hidden flex flex-col transition-colors duration-200">
      <GlobalEdgeGlow />
      <div className="glass-ambient" aria-hidden="true" />
      <CubesBackground theme={theme} />

      <div
        ref={scrollContainerRef}
        className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col"
      >
        {effectiveRoute === 'home' && (
          <LandingPage
            theme={theme}
            scrollContainerRef={scrollContainerRef}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            onNavigate={navigateTo}
          />
        )}

        {(effectiveRoute === 'login' || effectiveRoute === 'register') && (
          <AuthPage
            routeMode={effectiveRoute}
            registeredSuccess={registeredBanner}
            redirectNotice={dashboardGateNotice}
            lastRegisteredDraft={lastRegisteredDraft}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            onNavigate={navigateTo}
            onRegisterAccount={setLastRegisteredDraft}
            onAuthenticate={handleAuthenticate}
          />
        )}

        {effectiveRoute === 'dashboard' && user && (
          <>
            <Header
              user={user}
              activeTab={activeTab}
              onSelectTab={handleSelectTab}
              theme={theme}
              onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              elo={elo}
              honor={honor}
              walletBalance={walletBalance}
              stakeLocked={challenge.stakeLocked}
              pendingInvitesCount={pendingInvitesCount}
              onSignOut={handleSignOut}
            />

            <main className="max-w-7xl w-full mx-auto px-gutter-md md:px-gutter-lg lg:px-gutter-xl pt-gutter-md md:pt-gutter-lg lg:pt-gutter-xl pb-28 flex-1 flex flex-col gap-gutter-md lg:gap-gutter-lg">
              {activeTab === 'Dashboard' && (
                <DashboardView
                  theme={theme}
                  glassStyle={glassStyle}
                  tierLabel={user.tierLabel}
                  challenge={challenge}
                  elo={elo}
                  honor={honor}
                  accuracy={accuracy}
                  walletBalance={walletBalance}
                  rooms={roomSeats}
                  blueprints={INITIAL_BLUEPRINTS}
                  reviews={reviews}
                  invites={roomInvites}
                  auditEntries={auditEntries}
                  onNavigateTab={handleSelectTab}
                  onOpenNewChallenge={() => setNewChallengeOpen(true)}
                />
              )}

              {activeTab === 'Arena' && (
                <ArenaView
                  user={user}
                  theme={theme}
                  challenge={challenge}
                  feed={feed}
                  elo={elo}
                  honor={honor}
                  accuracy={accuracy}
                  walletBalance={walletBalance}
                  utcClock={utcClock}
                  onOpenNewChallenge={() => setNewChallengeOpen(true)}
                  onOpenCheckIn={() => setCheckInOpen(true)}
                  onToggleDialRun={handleToggleDialRun}
                  onSlingProof={handleSlingProof}
                  onForfeit={handleForfeit}
                  onToggleStake={handleToggleStake}
                  onChangeStakeAmount={handleChangeStakeAmount}
                  onFeedArm={handleFeedArm}
                  onFeedUndo={handleFeedUndo}
                  onFeedSettle={handleFeedSettle}
                />
              )}

              {activeTab === 'Blueprints' && (
                <BlueprintsView
                  blueprints={INITIAL_BLUEPRINTS}
                  activeTitle={challenge.title}
                  onLaunchBlueprint={handleLaunchBlueprint}
                  onOpenNewChallenge={() => setNewChallengeOpen(true)}
                />
              )}

              {activeTab === 'Rooms' && (
                <RoomsView
                  currentUsername={user.username}
                  seats={roomSeats}
                  onChallengeCompetitor={handleChallengeCompetitor}
                />
              )}

              {activeTab === 'Review' && (
                <ReviewView
                  reviews={reviews}
                  onVerify={handleVerifyReview}
                  onFlag={handleFlagReview}
                />
              )}

              {activeTab === 'Audit' && (
                <AuditView
                  entries={auditEntries}
                  walletBalance={walletBalance}
                  escrowLocked={challenge.stakeLocked ? challenge.stakeAmount : 0}
                  onAddVaultFunds={handleAddVaultFunds}
                />
              )}

              {activeTab === 'Notifications' && (
                <NotificationsView
                  theme={theme}
                  invites={roomInvites}
                  feed={feed}
                  auditEntries={auditEntries}
                  onAcceptInvite={handleAcceptInvite}
                  onDismissInvite={handleDismissInvite}
                  onLaunchAcceptedInvite={handleLaunchAcceptedInvite}
                  onRestoreInvites={handleRestoreInvites}
                />
              )}

              {activeTab === 'Profile' && (
                <ProfileView
                  user={user}
                  theme={theme}
                  glassStyle={glassStyle}
                  onChangeGlassStyle={handleChangeGlassStyle}
                  elo={elo}
                  honor={honor}
                  accuracy={accuracy}
                  walletBalance={walletBalance}
                  challenge={challenge}
                  utcClock={utcClock}
                  onNavigateTab={handleSelectTab}
                  onSignOut={handleSignOut}
                />
              )}
            </main>
          </>
        )}
      </div>

      {effectiveRoute === 'dashboard' && user && (
        <BottomDock
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          theme={theme}
          glassStyle={glassStyle}
        />
      )}

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed ${effectiveRoute === 'dashboard' ? 'bottom-24' : 'bottom-6'} right-gutter-lg z-40 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-sm shadow-lg flex items-center gap-gutter-sm font-label text-label-md text-light-on-surface dark:text-dark-on-surface`}
        >
          <span className="w-2 h-2 rounded-full bg-burnished-amber" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      <NewChallengeModal
        open={newChallengeOpen}
        theme={theme}
        onClose={() => setNewChallengeOpen(false)}
        onCreate={handleCreateChallenge}
      />

      <CheckInModal
        open={checkInOpen}
        challengeTitle={challenge.title}
        utcClock={utcClock}
        checkpointNumber={challenge.checkpointsCount + 1}
        onClose={() => setCheckInOpen(false)}
        onSubmitProof={handleCheckInSubmit}
      />
    </div>
  );
}
