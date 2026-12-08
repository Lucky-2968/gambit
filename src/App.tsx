import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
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
  ArenaRoom,
  AppRoute,
  AuditEntry,
  BlueprintItem,
  Challenge,
  FeedItem,
  FriendshipRecord,
  GlassStyle,
  NavTab,
  PublicProfileSummary,
  ReviewSubmission,
  RoomInvite,
  RoomSeat,
  ThemeMode,
  UserAccount,
} from './types';
import { supabase } from './lib/supabase';
import {
  createRoomInDb,
  ensureAndLoadUserBundle,
  fetchFriendshipsBundle,
  fetchMyRooms,
  fetchPublicRooms,
  fetchRoomSeats,
  insertBlueprintInDb,
  insertRunInDb,
  joinPrivateRoomByCodeInDb,
  joinPublicRoomInDb,
  leaveRoomInDb,
  removeFriendshipInDb,
  respondFriendRequestInDb,
  searchUserProfiles,
  sendFriendRequestInDb,
  updateRunInDb,
  updateUserProfileInDb,
} from './lib/gambitSupabase';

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
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const activeRunIdRef = useRef<string | null>(null);
  activeRunIdRef.current = activeRunId;

  const [customBlueprints, setCustomBlueprints] = useState<BlueprintItem[]>([]);
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [myRooms, setMyRooms] = useState<ArenaRoom[]>([]);
  const [publicRooms, setPublicRooms] = useState<ArenaRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);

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

  const hydratedUserIdRef = useRef<string | null>(null);
  const hydratingUserIdRef = useRef<string | null>(null);

  const allBlueprints = useMemo(
    () => [...customBlueprints, ...INITIAL_BLUEPRINTS],
    [customBlueprints]
  );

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

  const hydrateSupabaseUser = useCallback(
    async (authUser: User, options?: { forceNavigate?: boolean }) => {
      if (
        hydratedUserIdRef.current === authUser.id ||
        hydratingUserIdRef.current === authUser.id
      ) {
        if (options?.forceNavigate) {
          navigateTo('/dashboard/?view=dashboard');
        }
        return;
      }

      hydratingUserIdRef.current = authUser.id;
      try {
        const bundle = await ensureAndLoadUserBundle(authUser);
        if (!bundle) return;

        hydratedUserIdRef.current = authUser.id;
        setUser(bundle.account);
        setElo(bundle.account.elo);
        setHonor(bundle.account.honor);
        setAccuracy(bundle.account.accuracy);
        setWalletBalance(bundle.account.walletBalance);
        setChallenge(bundle.activeChallenge ?? createFreshChallenge(bundle.account));
        setActiveRunId(bundle.activeRunId);
        setAuditEntries(bundle.auditEntries);
        setCustomBlueprints(bundle.customBlueprints);
        setFriendships(bundle.friendships);
        setMyRooms(bundle.myRooms);
        setPublicRooms(bundle.publicRooms);
        setActiveRoomId(bundle.activeRoomId);
        setRoomSeats(bundle.activeRoomSeats);
        setFeed([]);
        setReviews([]);
        setRoomInvites([]);

        const currentPath =
          typeof window !== 'undefined'
            ? window.location.pathname.replace(/\/+$/, '') || '/'
            : '/';

        if (
          options?.forceNavigate ||
          currentPath === '/login' ||
          currentPath === '/register'
        ) {
          navigateTo('/dashboard/?view=dashboard');
          showNotice(`Welcome back, ${bundle.account.displayName}. Synced from Supabase.`);
        }
      } finally {
        hydratingUserIdRef.current = null;
      }
    },
    [navigateTo, showNotice]
  );

  // On mount: validate Supabase user with getUser() and subscribe to auth changes
  useEffect(() => {
    let mounted = true;

    const validateUser = async () => {
      if (!supabase) {
        setAuthInitialized(true);
        return;
      }

      const {
        data: { user: supabaseUser },
        error,
      } = await supabase.auth.getUser();

      if (!mounted) return;

      if (error || !supabaseUser) {
        await supabase.auth.signOut();
        if (typeof window !== 'undefined') {
          localStorage.removeItem('supabase.auth.token');
          sessionStorage.removeItem('supabase.auth.token');
        }
        hydratedUserIdRef.current = null;
        setUser(null);
      } else {
        await hydrateSupabaseUser(supabaseUser);
      }

      if (mounted) {
        setAuthInitialized(true);
      }
    };

    validateUser();

    const authListener = supabase?.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT') {
        hydratedUserIdRef.current = null;
        setUser(null);
        return;
      }
      if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session?.user) {
        void hydrateSupabaseUser(session.user);
      }
    });

    return () => {
      mounted = false;
      authListener?.data.subscription.unsubscribe();
    };
  }, [hydrateSupabaseUser]);

  const appendAudit = useCallback(
    (
      entry: Omit<AuditEntry, 'id' | 'timestampUtc' | 'txHash'>,
      runSnapshot?: Partial<Challenge> & { status?: 'active' | 'completed' | 'forfeited' | 'audit' }
    ) => {
      const hash = `0x4102...${Math.random().toString(16).slice(2, 6).toUpperCase()}`;
      const ts = formatUtcNow();
      const localId = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

      setAuditEntries((prev) => [
        {
          ...entry,
          id: localId,
          timestampUtc: ts,
          txHash: hash,
        },
        ...prev,
      ]);

      if (user && user.mode !== 'guest') {
        void insertRunInDb(user.id, {
          title: runSnapshot?.title ?? challenge.title,
          category: runSnapshot?.category ?? challenge.category,
          difficulty: runSnapshot?.difficulty ?? challenge.difficulty,
          targetSeconds: runSnapshot?.targetSeconds ?? challenge.targetSeconds,
          elapsedSeconds: runSnapshot?.elapsedSeconds ?? challenge.elapsedSeconds,
          stakeAmount: runSnapshot?.stakeAmount ?? challenge.stakeAmount,
          stakeLocked: runSnapshot?.stakeLocked ?? challenge.stakeLocked,
          checkpointsCount: runSnapshot?.checkpointsCount ?? challenge.checkpointsCount,
          status: runSnapshot?.status ?? 'audit',
          eventType: entry.type,
          summary: entry.summary,
          amountDelta: entry.amountDelta,
          eloDelta: entry.eloDelta,
          honorDelta: entry.honorDelta,
          txHash: hash,
          timestampUtc: ts,
        }).then((insertedId) => {
          if (insertedId && runSnapshot?.status === 'active') {
            setActiveRunId(insertedId);
          }
        });
      }
    },
    [challenge, user]
  );

  const handleAuthenticate = useCallback(
    (account: UserAccount) => {
      setUser(account);
      setElo(account.elo);
      setHonor(account.honor);
      setAccuracy(account.accuracy);
      setWalletBalance(account.walletBalance);
      setChallenge(createFreshChallenge(account));
      setActiveRunId(null);
      setCustomBlueprints([]);
      setFriendships([]);
      setMyRooms([]);
      setPublicRooms([]);
      setActiveRoomId(null);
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
    hydratedUserIdRef.current = null;
    if (supabase) {
      await supabase.auth.signOut();
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('supabase.auth.token');
      sessionStorage.removeItem('supabase.auth.token');
    }
    setUser(null);
    setActiveRunId(null);
    setCustomBlueprints([]);
    setFriendships([]);
    setMyRooms([]);
    setPublicRooms([]);
    setActiveRoomId(null);
    setRoomSeats([]);
    setAuditEntries([]);
    setFeed([]);
    setReviews([]);
    setRoomInvites([]);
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
    setChallenge((prev) => {
      const nextRunning = !prev.isRunning;
      if (!nextRunning && user && user.mode !== 'guest' && activeRunIdRef.current) {
        void updateRunInDb(activeRunIdRef.current, user.id, {
          elapsedSeconds: prev.elapsedSeconds,
          checkpointsCount: prev.checkpointsCount,
        });
      }
      return {
        ...prev,
        isRunning: nextRunning,
        forfeited: false,
      };
    });
  }, [user]);

  const handleSlingProof = useCallback(() => {
    const nextCheckpoints = challenge.checkpointsCount + 1;
    const nextHonor = Math.min(100, honor + 1);
    const nextElo = elo + 4;
    const nextExp = (user?.exp ?? 0) + 25;
    const nextRp = (user?.rp ?? 0) + 10;
    const nextLevel = Math.max(1, Math.floor(nextExp / 100) + 1);

    setChallenge((prev) => ({
      ...prev,
      checkpointsCount: nextCheckpoints,
    }));
    setHonor(nextHonor);
    setElo(nextElo);
    setUser((prev) =>
      prev
        ? {
            ...prev,
            level: nextLevel,
            exp: nextExp,
            rp: nextRp,
            elo: nextElo,
            honor: nextHonor,
            tierLabel: deriveTierLabel(nextElo, nextLevel),
          }
        : prev
    );

    if (user && user.mode !== 'guest') {
      void updateUserProfileInDb(user.id, {
        level: nextLevel,
        exp: nextExp,
        rp: nextRp,
        elo: nextElo,
        honor: nextHonor,
      });
      if (activeRunIdRef.current) {
        void updateRunInDb(activeRunIdRef.current, user.id, {
          elapsedSeconds: challenge.elapsedSeconds,
          checkpointsCount: nextCheckpoints,
        });
      }
    }

    appendAudit({
      type: 'Sling Proof',
      summary: `Checkpoint proof logged for ${challenge.title}`,
      amountDelta: 0,
      eloDelta: 4,
      honorDelta: 1,
    });
    showNotice('Proof logged with timestamp lock (+4 ELO, +25 EXP).');
  }, [appendAudit, challenge.checkpointsCount, challenge.elapsedSeconds, challenge.title, elo, honor, showNotice, user]);

  const handleCheckInSubmit = useCallback(
    (note: string) => {
      const nextCount = challenge.checkpointsCount + 1;
      const nextElapsed = Math.min(challenge.targetSeconds, challenge.elapsedSeconds + 120);
      const nextElo = elo + 8;
      const nextHonor = Math.min(100, honor + 1);
      const nextExp = (user?.exp ?? 0) + 40;
      const nextRp = (user?.rp ?? 0) + 15;
      const nextLevel = Math.max(1, Math.floor(nextExp / 100) + 1);

      setChallenge((prev) => ({
        ...prev,
        checkpointsCount: nextCount,
        elapsedSeconds: nextElapsed,
      }));
      setElo(nextElo);
      setHonor(nextHonor);
      setUser((prev) =>
        prev
          ? {
              ...prev,
              level: nextLevel,
              exp: nextExp,
              rp: nextRp,
              elo: nextElo,
              honor: nextHonor,
              tierLabel: deriveTierLabel(nextElo, nextLevel),
            }
          : prev
      );

      if (user && user.mode !== 'guest') {
        void updateUserProfileInDb(user.id, {
          level: nextLevel,
          exp: nextExp,
          rp: nextRp,
          elo: nextElo,
          honor: nextHonor,
        });
        if (activeRunIdRef.current) {
          void updateRunInDb(activeRunIdRef.current, user.id, {
            elapsedSeconds: nextElapsed,
            checkpointsCount: nextCount,
          });
        }
      }

      appendAudit({
        type: 'Checkpoint Proof',
        summary: `Checkpoint #${nextCount}: ${note}`,
        amountDelta: 0,
        eloDelta: 8,
        honorDelta: 1,
      });
      showNotice(`Checkpoint #${nextCount} verified and logged to Audit.`);
    },
    [appendAudit, challenge.checkpointsCount, challenge.elapsedSeconds, challenge.targetSeconds, elo, honor, showNotice, user]
  );

  const handleCompleteRun = useCallback(() => {
    const stakeRefund = challenge.stakeLocked ? challenge.stakeAmount : 0;
    const nextWallet = walletBalance + stakeRefund;
    const nextElo = elo + 18;
    const nextHonor = Math.min(100, honor + 2);
    const nextExp = (user?.exp ?? 0) + 65;
    const nextRp = (user?.rp ?? 0) + 25;
    const nextLevel = Math.max(1, Math.floor(nextExp / 100) + 1);

    setChallenge((prev) => ({
      ...prev,
      isRunning: false,
      stakeLocked: false,
      elapsedSeconds: prev.targetSeconds,
    }));
    setWalletBalance(nextWallet);
    setElo(nextElo);
    setHonor(nextHonor);
    setUser((prev) =>
      prev
        ? {
            ...prev,
            level: nextLevel,
            exp: nextExp,
            rp: nextRp,
            elo: nextElo,
            honor: nextHonor,
            walletBalance: nextWallet,
            tierLabel: deriveTierLabel(nextElo, nextLevel),
          }
        : prev
    );

    if (user && user.mode !== 'guest') {
      void updateUserProfileInDb(user.id, {
        level: nextLevel,
        exp: nextExp,
        rp: nextRp,
        elo: nextElo,
        honor: nextHonor,
        walletBalance: nextWallet,
        lockedStake: 0,
      });
      if (activeRunIdRef.current) {
        void updateRunInDb(activeRunIdRef.current, user.id, {
          status: 'completed',
          elapsedSeconds: challenge.targetSeconds,
          stakeLocked: false,
          eloDelta: 18,
          honorDelta: 2,
          amountDelta: stakeRefund,
        });
        setActiveRunId(null);
      }
    }

    appendAudit(
      {
        type: 'Completed Run',
        summary: `Completed sprint: ${challenge.title} (+18 ELO, +65 EXP${stakeRefund > 0 ? `, ₹${stakeRefund} stake returned` : ''})`,
        amountDelta: stakeRefund,
        eloDelta: 18,
        honorDelta: 2,
      },
      {
        status: 'completed',
        elapsedSeconds: challenge.targetSeconds,
        stakeLocked: false,
      }
    );
    showNotice('Sprint completed & persisted (+18 ELO, +65 EXP).');
  }, [appendAudit, challenge.stakeAmount, challenge.stakeLocked, challenge.targetSeconds, challenge.title, elo, honor, showNotice, user, walletBalance]);

  const handleForfeit = useCallback(() => {
    const nextHonor = Math.max(0, honor - 3);
    const nextAccuracy = Math.max(0, accuracy - 4);
    const nextElo = Math.max(800, elo - 15);
    const lostStake = challenge.stakeLocked ? challenge.stakeAmount : 0;

    setChallenge((prev) => ({
      ...prev,
      elapsedSeconds: 0,
      checkpointsCount: 0,
      isRunning: false,
      forfeited: true,
      stakeLocked: false,
    }));
    setHonor(nextHonor);
    setAccuracy(nextAccuracy);
    setElo(nextElo);
    setUser((prev) =>
      prev
        ? {
            ...prev,
            elo: nextElo,
            honor: nextHonor,
            accuracy: nextAccuracy,
            tierLabel: deriveTierLabel(nextElo, prev.level),
          }
        : prev
    );

    if (user && user.mode !== 'guest') {
      void updateUserProfileInDb(user.id, {
        elo: nextElo,
        honor: nextHonor,
        accuracy: nextAccuracy,
        lockedStake: 0,
      });
      if (activeRunIdRef.current) {
        void updateRunInDb(activeRunIdRef.current, user.id, {
          status: 'forfeited',
          elapsedSeconds: 0,
          stakeLocked: false,
          eloDelta: -15,
          honorDelta: -3,
          amountDelta: -lostStake,
        });
        setActiveRunId(null);
      }
    }

    appendAudit(
      {
        type: 'Forfeit',
        summary: `Forfeited sprint (timer reset to 00:00): ${challenge.title}`,
        amountDelta: -lostStake,
        eloDelta: -15,
        honorDelta: -3,
      },
      { status: 'forfeited', elapsedSeconds: 0, stakeLocked: false }
    );
    showNotice('Sprint forfeited — timer reset to 00:00.');
  }, [accuracy, appendAudit, challenge.stakeAmount, challenge.stakeLocked, challenge.title, elo, honor, showNotice, user]);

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
      const nextWallet = nextLocked
        ? walletBalance - challenge.stakeAmount
        : walletBalance + challenge.stakeAmount;

      setChallenge((prev) => ({ ...prev, stakeLocked: nextLocked }));
      setWalletBalance(nextWallet);
      setUser((prev) => (prev ? { ...prev, walletBalance: nextWallet } : prev));

      if (user && user.mode !== 'guest') {
        void updateUserProfileInDb(user.id, {
          walletBalance: nextWallet,
          lockedStake: nextLocked ? challenge.stakeAmount : 0,
        });
        if (activeRunIdRef.current) {
          void updateRunInDb(activeRunIdRef.current, user.id, {
            stakeAmount: challenge.stakeAmount,
            stakeLocked: nextLocked,
          });
        }
      }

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
    [appendAudit, challenge.stakeAmount, challenge.stakeLocked, challenge.title, showNotice, user, walletBalance]
  );

  const handleAddVaultFunds = useCallback(
    (amount: number) => {
      const nextWallet = walletBalance + amount;
      setWalletBalance(nextWallet);
      setUser((prev) => (prev ? { ...prev, walletBalance: nextWallet } : prev));

      if (user && user.mode !== 'guest') {
        void updateUserProfileInDb(user.id, { walletBalance: nextWallet });
      }

      appendAudit({
        type: 'Escrow Lock',
        summary: `Added ₹${amount} to personal savings vault`,
        amountDelta: amount,
        eloDelta: 0,
        honorDelta: 0,
      });
      showNotice(`Added ₹${amount} to personal vault.`);
    },
    [appendAudit, showNotice, user, walletBalance]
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
      saveAsBlueprint?: boolean;
    }) => {
      const ratingPrefix =
        data.difficulty === 'Mythic' ? '2100' : data.difficulty === 'Extreme' ? '1850' : '1400';
      const nextChallenge: Challenge = {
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
        matchMode: 'personal',
      };
      setChallenge(nextChallenge);

      if (data.saveAsBlueprint) {
        const bpDraft: Omit<BlueprintItem, 'id'> = {
          title: data.title,
          category: data.category,
          eloRequirement: Number(ratingPrefix),
          difficulty: data.difficulty,
          durationMinutes: data.durationMinutes,
          defaultStake: data.stakeAmount,
          trackType: 'Track 1 Checkpoint Proof (EXIF + UTC)',
          completionRate: '100%',
          description: `Custom ${data.durationMinutes}-minute ${data.difficulty} sprint in ${data.category}.`,
          isCustom: true,
        };
        if (user && user.mode !== 'guest') {
          void insertBlueprintInDb(user.id, bpDraft).then((saved) => {
            if (saved) {
              setCustomBlueprints((prev) => [saved, ...prev]);
            }
          });
        } else {
          setCustomBlueprints((prev) => [
            { ...bpDraft, id: `bp-local-${Date.now()}` },
            ...prev,
          ]);
        }
      }

      appendAudit(
        {
          type: 'Challenge Start',
          summary: `Started sprint: ${data.title} (${data.durationMinutes}m · ₹${data.stakeAmount})`,
          amountDelta: 0,
          eloDelta: 0,
          honorDelta: 0,
        },
        {
          ...nextChallenge,
          status: 'active',
        }
      );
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

  // Profile & Friends Persistence Callbacks
  const handleUpdateProfile = useCallback(
    async (patch: { displayName: string; username: string; bio: string }) => {
      if (!user) return { ok: false, error: 'Not signed in.' };
      if (user.mode !== 'guest') {
        const res = await updateUserProfileInDb(user.id, patch);
        if (!res.ok) return res;
      }
      setUser((prev) => (prev ? { ...prev, ...patch } : prev));
      showNotice('Profile saved.');
      return { ok: true };
    },
    [showNotice, user]
  );

  const handleSearchProfiles = useCallback(
    async (query: string): Promise<PublicProfileSummary[]> => {
      if (!user || user.mode === 'guest') return [];
      return searchUserProfiles(query, user.id);
    },
    [user]
  );

  const handleSendFriendRequest = useCallback(
    async (targetUserId: string) => {
      if (!user || user.mode === 'guest') {
        return { ok: false, error: 'Sign in to add friends.' };
      }
      const res = await sendFriendRequestInDb(user.id, targetUserId);
      if (res.ok) {
        const updated = await fetchFriendshipsBundle(user.id);
        setFriendships(updated);
        showNotice('Friend request sent.');
      } else if (res.error) {
        showNotice(res.error);
      }
      return res;
    },
    [showNotice, user]
  );

  const handleRespondFriendRequest = useCallback(
    async (friendshipId: string, status: 'accepted' | 'declined') => {
      if (!user || user.mode === 'guest') return;
      await respondFriendRequestInDb(friendshipId, status);
      const updated = await fetchFriendshipsBundle(user.id);
      setFriendships(updated);
      showNotice(status === 'accepted' ? 'Friend request accepted.' : 'Friend request declined.');
    },
    [showNotice, user]
  );

  const handleRemoveFriendship = useCallback(
    async (friendshipId: string) => {
      if (!user || user.mode === 'guest') return;
      await removeFriendshipInDb(friendshipId);
      const updated = await fetchFriendshipsBundle(user.id);
      setFriendships(updated);
      showNotice('Friend relationship removed.');
    },
    [showNotice, user]
  );

  // Public & Private Rooms Persistence Callbacks
  const handleSelectRoom = useCallback(async (roomId: string) => {
    setActiveRoomId(roomId);
    const seats = await fetchRoomSeats(roomId);
    setRoomSeats(seats);
  }, []);

  const handleSearchPublicRooms = useCallback(
    async (query: string) => {
      if (!user) return;
      const rooms = await fetchPublicRooms(query, user.id);
      setPublicRooms(rooms);
    },
    [user]
  );

  const handleCreateRoom = useCallback(
    async (payload: {
      name: string;
      description: string;
      category: string;
      difficulty: 'Standard' | 'Hard' | 'Extreme' | 'Mythic';
      durationMinutes: number;
      defaultStake: number;
      eloFloor: number;
      maxSeats: number;
      isPublic: boolean;
    }) => {
      if (!user || user.mode === 'guest') {
        return { ok: false, error: 'Sign in with an account to create rooms.' };
      }
      const res = await createRoomInDb({
        creator: user,
        ...payload,
        activeChallengeTitle: challenge.title,
      });
      if (!res.room) {
        return { ok: false, error: res.error || 'Failed creating room.' };
      }
      const [mine, pub, seats] = await Promise.all([
        fetchMyRooms(user.id),
        fetchPublicRooms('', user.id),
        fetchRoomSeats(res.room.id),
      ]);
      setMyRooms(mine);
      setPublicRooms(pub);
      setActiveRoomId(res.room.id);
      setRoomSeats(seats);
      showNotice(`Created ${res.room.isPublic ? 'public' : 'private'} room (${res.room.code}).`);
      return { ok: true };
    },
    [challenge.title, showNotice, user]
  );

  const handleJoinPublicRoom = useCallback(
    async (room: ArenaRoom) => {
      if (!user || user.mode === 'guest') return;
      const res = await joinPublicRoomInDb(room, user, challenge.title);
      if (!res.ok) {
        showNotice(res.error || 'Could not join room.');
        return;
      }
      const [mine, pub, seats] = await Promise.all([
        fetchMyRooms(user.id),
        fetchPublicRooms('', user.id),
        fetchRoomSeats(room.id),
      ]);
      setMyRooms(mine);
      setPublicRooms(pub);
      setActiveRoomId(room.id);
      setRoomSeats(seats);
      showNotice(`Joined ${room.name} (${room.code}).`);
    },
    [challenge.title, showNotice, user]
  );

  const handleJoinRoomByCode = useCallback(
    async (code: string) => {
      if (!user || user.mode === 'guest') {
        return { ok: false, error: 'Sign in with an account to join private rooms.' };
      }
      const res = await joinPrivateRoomByCodeInDb(code, challenge.title);
      if (!res.roomId) {
        return { ok: false, error: res.error || 'Room code not found.' };
      }
      const [mine, pub, seats] = await Promise.all([
        fetchMyRooms(user.id),
        fetchPublicRooms('', user.id),
        fetchRoomSeats(res.roomId),
      ]);
      setMyRooms(mine);
      setPublicRooms(pub);
      setActiveRoomId(res.roomId);
      setRoomSeats(seats);
      showNotice('Joined private room.');
      return { ok: true };
    },
    [challenge.title, showNotice, user]
  );

  const handleLeaveRoom = useCallback(
    async (roomId: string) => {
      if (!user || user.mode === 'guest') return;
      await leaveRoomInDb(roomId, user.id);
      const [mine, pub] = await Promise.all([
        fetchMyRooms(user.id),
        fetchPublicRooms('', user.id),
      ]);
      setMyRooms(mine);
      setPublicRooms(pub);
      const nextRoomId = mine[0]?.id ?? null;
      setActiveRoomId(nextRoomId);
      setRoomSeats(nextRoomId ? await fetchRoomSeats(nextRoomId) : []);
      showNotice('Left room.');
    },
    [showNotice, user]
  );

  const handleChallengeCompetitor = useCallback(
    (seat: RoomSeat) => {
      setFeed((prev) => [
        {
          id: `feed-duel-${Date.now()}`,
          kind: 'challenge',
          icon: 'swords',
          title: `Outgoing Duel to ${seat.handle}`,
          description: `Challenged Seat #${seat.seatNumber}/10 (${seat.activeChallenge}) • ${seat.elo} ELO`,
          mobileDescription: `${seat.handle} • Seat #${seat.seatNumber}`,
          tabletDescription: `${seat.handle} • ${seat.elo} ELO`,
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
      const nextHonor = Math.min(100, honor + 1);
      const nextElo = elo + 2;
      setReviews((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: 'verified' } : r))
      );
      setHonor(nextHonor);
      setElo(nextElo);
      setUser((prev) =>
        prev
          ? {
              ...prev,
              honor: nextHonor,
              elo: nextElo,
              tierLabel: deriveTierLabel(nextElo, prev.level),
            }
          : prev
      );
      if (user && user.mode !== 'guest') {
        void updateUserProfileInDb(user.id, { honor: nextHonor, elo: nextElo });
      }
      appendAudit({
        type: 'Checkpoint Proof',
        summary: `Peer-verified checkpoint submission (${id})`,
        amountDelta: 0,
        eloDelta: 2,
        honorDelta: 1,
      });
      showNotice('Peer proof verified (+1 Honor).');
    },
    [appendAudit, elo, honor, showNotice, user]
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
      const nextHonor = Math.min(100, honor + 1);
      setRoomInvites((prev) =>
        prev.map((item) =>
          item.id === invite.id ? { ...item, status: 'accepted' } : item
        )
      );
      setHonor(nextHonor);
      setUser((prev) => (prev ? { ...prev, honor: nextHonor } : prev));
      if (user && user.mode !== 'guest') {
        void updateUserProfileInDb(user.id, { honor: nextHonor });
      }
      appendAudit({
        type: 'Room Invite',
        summary: `Accepted room invite: ${invite.challengeTitle} from ${invite.hostHandle}`,
        amountDelta: 0,
        eloDelta: 0,
        honorDelta: 1,
      });
      showNotice(`Invite accepted — ${invite.seatLabel} reserved for ${invite.challengeTitle}.`);
    },
    [appendAudit, honor, showNotice, user]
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

  const handleAcceptFriendship = useCallback(
    (friendship: FriendshipRecord) => {
      // Accept the friendship request
      if (!supabase) return;
      void supabase
        .from('friendships')
        .update({ status: 'accepted' })
        .eq('id', friendship.id);
      // Update local state
      setFriendships((prev) =>
        prev.map((f) => (f.id === friendship.id ? { ...f, status: 'accepted' } : f))
      );
      showNotice(`Friend request accepted — @${friendship.friend.username} is now a friend.`);
    },
    []
  );

  const handleDeclineFriendship = useCallback(
    (friendshipId: string) => {
      // Decline the friendship request
      if (!supabase) return;
      void supabase
        .from('friendships')
        .update({ status: 'declined' })
        .eq('id', friendshipId);
      // Update local state
      setFriendships((prev) =>
        prev.map((f) => (f.id === friendshipId ? { ...f, status: 'declined' } : f))
      );
      showNotice('Friend request declined.');
    },
    []
  );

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
            onSupabaseAuthenticated={(authUser) =>
              hydrateSupabaseUser(authUser, { forceNavigate: true })
            }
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
                  publicRoomsCount={publicRooms.length}
                  blueprints={allBlueprints}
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
                  onCompleteRun={handleCompleteRun}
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
                  blueprints={allBlueprints}
                  activeTitle={challenge.title}
                  onLaunchBlueprint={handleLaunchBlueprint}
                  onOpenNewChallenge={() => setNewChallengeOpen(true)}
                />
              )}

              {activeTab === 'Rooms' && (
                <RoomsView
                  currentUsername={user.username}
                  userMode={user.mode}
                  userElo={elo}
                  seats={roomSeats}
                  myRooms={myRooms}
                  publicRooms={publicRooms}
                  activeRoomId={activeRoomId}
                  onSelectRoom={handleSelectRoom}
                  onCreateRoom={handleCreateRoom}
                  onSearchPublicRooms={handleSearchPublicRooms}
                  onJoinPublicRoom={handleJoinPublicRoom}
                  onJoinRoomByCode={handleJoinRoomByCode}
                  onLeaveRoom={handleLeaveRoom}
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
                  friendships={friendships}
                  onAcceptInvite={handleAcceptInvite}
                  onDismissInvite={handleDismissInvite}
                  onLaunchAcceptedInvite={handleLaunchAcceptedInvite}
                  onRestoreInvites={handleRestoreInvites}
                  onAcceptFriendship={handleAcceptFriendship}
                  onDeclineFriendship={handleDeclineFriendship}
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
                  friendships={friendships}
                  onUpdateProfile={handleUpdateProfile}
                  onSearchProfiles={handleSearchProfiles}
                  onSendFriendRequest={handleSendFriendRequest}
                  onRespondFriendRequest={handleRespondFriendRequest}
                  onRemoveFriendship={handleRemoveFriendship}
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
