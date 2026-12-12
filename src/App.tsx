import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ArenaView, VerdictResultSummary } from './components/ArenaView';
import { AuthPage, RegisteredUserDraft } from './components/AuthPage';
import { BottomDock } from './components/BottomDock';
import { CubesBackground } from './components/CubesBackground';
import { DashboardView } from './components/DashboardView';
import { GlobalEdgeGlow } from './components/GlobalEdgeGlow';
import { Header } from './components/Header';
import { LandingPage } from './components/LandingPage';
import {
  CheckInModal,
  FastCompletionVerificationPayload,
  FastCompletionVerifyModal,
  ForfeitModal,
  NewChallengeModal,
} from './components/Modals';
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
import { detectDefaultCurrencyCode, formatCurrency } from './lib/currency';
import {
  calculateDifficultyAndElo,
  computeTopicBaseline,
  evaluateCompletionVerdict,
  formatDurationShort,
  isFastCompletion,
} from './lib/difficulty';
import {
  resolveThemeOriginFromEvent,
  triggerInkBleedThemeChange,
} from './lib/inkBleedTheme';
import {
  ArenaRoom,
  AppRoute,
  AuditEntry,
  BlueprintItem,
  Challenge,
  ChessVerdict,
  CurrencyCode,
  DifficultyTier,
  FeedItem,
  FriendshipRecord,
  GlassStyle,
  MatchMode,
  NavTab,
  ProofMediaType,
  PublicProfileSummary,
  ReviewSubmission,
  RoomInvite,
  RoomSeat,
  RunRecord,
  ThemeMode,
  UserAccount,
} from './types';
import { supabase } from './lib/supabase';
import {
  createRoomInDb,
  deleteRunInDb,
  ensureAndLoadUserBundle,
  extendRoomTimerInDb,
  fetchFriendshipsBundle,
  fetchMyRooms,
  fetchPublicRooms,
  fetchRoomById,
  fetchRoomSeats,
  fetchTopicBaselineFromDb,
  insertBlueprintInDb,
  insertRunInDb,
  joinPrivateRoomByCodeInDb,
  joinPublicRoomInDb,
  leaveRoomInDb,
  removeFriendshipInDb,
  resetRoomTimerInDb,
  respondFriendRequestInDb,
  searchUserProfiles,
  sendFriendRequestInDb,
  startOrResumeRoomTimerInDb,
  subscribeToRoom,
  updateRunInDb,
  updateUserProfileInDb,
  voteRoomPauseInDb,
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
  const [hasActiveRun, setHasActiveRun] = useState(false);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const activeRunIdRef = useRef<string | null>(null);
  activeRunIdRef.current = activeRunId;

  const [runHistory, setRunHistory] = useState<RunRecord[]>([]);
  const [lastVerdict, setLastVerdict] = useState<VerdictResultSummary | null>(null);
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
  const [forfeitModalOpen, setForfeitModalOpen] = useState(false);
  const [pendingFastCompletion, setPendingFastCompletion] = useState<{
    actualSeconds: number;
    targetSeconds: number;
    baselineSeconds: number;
    baselineSourceLabel: string;
    communityCount: number;
    communityAvgSeconds: number | null;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const currency: CurrencyCode = user?.currency ?? detectDefaultCurrencyCode();

  const hydratedUserIdRef = useRef<string | null>(null);
  const hydratingUserIdRef = useRef<string | null>(null);

  const allBlueprints = useMemo(
    () => [...customBlueprints, ...INITIAL_BLUEPRINTS],
    [customBlueprints]
  );

  const forfeitLogs = useMemo(
    () => runHistory.filter((r) => r.status === 'forfeited'),
    [runHistory]
  );

  const forfeitReminders = useMemo(
    () => runHistory.filter((r) => r.status === 'forfeited' && r.retryReminderActive),
    [runHistory]
  );

  const incomingFriendRequestsCount = useMemo(
    () =>
      user
        ? friendships.filter(
            (f) => f.status === 'pending' && f.addresseeId === user.id
          ).length
        : 0,
    [friendships, user]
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

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab]);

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

  const handleToggleTheme = useCallback(
    (event?: React.MouseEvent<HTMLElement>) => {
      const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
      const origin = resolveThemeOriginFromEvent(event);
      triggerInkBleedThemeChange({
        nextTheme,
        origin,
        applyTheme: setTheme,
      });
    },
    [theme]
  );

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
    }, 3400);
  }, []);

  const refreshActiveRoomState = useCallback(async (roomId: string, userId: string) => {
    const [freshRoom, seats] = await Promise.all([
      fetchRoomById(roomId, userId),
      fetchRoomSeats(roomId),
    ]);
    if (freshRoom) {
      setMyRooms((prev) =>
        prev.some((r) => r.id === freshRoom.id)
          ? prev.map((r) => (r.id === freshRoom.id ? freshRoom : r))
          : prev
      );
      setPublicRooms((prev) =>
        prev.map((r) => (r.id === freshRoom.id ? freshRoom : r))
      );
    }
    setRoomSeats(seats);
  }, []);

  // Realtime sync for the active room timer + unanimous pause votes
  useEffect(() => {
    if (!activeRoomId || !user || user.mode === 'guest') return undefined;
    return subscribeToRoom(activeRoomId, () => {
      void refreshActiveRoomState(activeRoomId, user.id);
    });
  }, [activeRoomId, refreshActiveRoomState, user]);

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
        setHasActiveRun(Boolean(bundle.activeChallenge));
        setChallenge(bundle.activeChallenge ?? createFreshChallenge(bundle.account));
        setActiveRunId(bundle.activeRunId);
        setRunHistory(bundle.runHistory);
        setLastVerdict(null);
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
      runSnapshot?: Partial<Challenge> & {
        status?: 'active' | 'completed' | 'forfeited' | 'audit';
        verdict?: ChessVerdict | '';
        verdictBreakdown?: string;
        forfeitReason?: string;
        forfeitAdvice?: string;
        retryReminderActive?: boolean;
        baselineSeconds?: number;
        extendedSeconds?: number;
        evaluatedHardnessScore?: number;
        taskDescription?: string;
        verificationNotes?: string;
        verificationRepoUrl?: string;
        verificationQuizScore?: number;
        verificationPassed?: boolean;
        skipDbInsert?: boolean;
      }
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

      if (!runSnapshot?.skipDbInsert && user && user.mode !== 'guest') {
        const mode = runSnapshot?.matchMode ?? challenge.matchMode;
        void insertRunInDb(user.id, {
          title: runSnapshot?.title ?? challenge.title,
          category: runSnapshot?.category ?? challenge.category,
          taskDescription: runSnapshot?.taskDescription ?? challenge.taskDescription,
          difficulty: runSnapshot?.difficulty ?? challenge.difficulty,
          evaluatedHardnessScore:
            runSnapshot?.evaluatedHardnessScore ?? challenge.evaluatedHardnessScore,
          matchMode: mode,
          targetSeconds: runSnapshot?.targetSeconds ?? challenge.targetSeconds,
          elapsedSeconds: runSnapshot?.elapsedSeconds ?? challenge.elapsedSeconds,
          extendedSeconds: runSnapshot?.extendedSeconds ?? challenge.extendedSeconds,
          stakeAmount: mode === 'online' ? 0 : (runSnapshot?.stakeAmount ?? challenge.stakeAmount),
          stakeLocked: mode === 'online' ? false : (runSnapshot?.stakeLocked ?? challenge.stakeLocked),
          checkpointsCount: runSnapshot?.checkpointsCount ?? challenge.checkpointsCount,
          status: runSnapshot?.status ?? 'audit',
          eventType: entry.type,
          summary: entry.summary,
          amountDelta: entry.amountDelta,
          eloDelta: entry.eloDelta,
          honorDelta: entry.honorDelta,
          txHash: hash,
          timestampUtc: ts,
          roomId: runSnapshot?.roomId ?? challenge.roomId ?? null,
          proofMediaUrl: entry.proofMediaUrl ?? runSnapshot?.proofMediaUrl,
          proofMediaType: entry.proofMediaType ?? runSnapshot?.proofMediaType,
          proofFileName: entry.proofFileName ?? runSnapshot?.proofFileName,
          proofMimeType: entry.proofMimeType ?? runSnapshot?.proofMimeType,
          proofFileSize: entry.proofFileSize ?? runSnapshot?.proofFileSize,
          verdict: runSnapshot?.verdict ?? entry.verdict,
          verdictBreakdown: runSnapshot?.verdictBreakdown ?? entry.verdictBreakdown,
          forfeitReason: runSnapshot?.forfeitReason ?? entry.forfeitReason,
          forfeitAdvice: runSnapshot?.forfeitAdvice ?? entry.forfeitAdvice,
          retryReminderActive: runSnapshot?.retryReminderActive ?? entry.retryReminderActive,
          baselineSeconds: runSnapshot?.baselineSeconds ?? challenge.baselineSeconds,
          verificationNotes: runSnapshot?.verificationNotes,
          verificationRepoUrl: runSnapshot?.verificationRepoUrl,
          verificationQuizScore: runSnapshot?.verificationQuizScore,
          verificationPassed: runSnapshot?.verificationPassed,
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
      setHasActiveRun(false);
      setChallenge(createFreshChallenge(account));
      setActiveRunId(null);
      setRunHistory([]);
      setLastVerdict(null);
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
          summary: `Fresh account initialized for @${account.username} (Level ${account.level}, ${account.honor} Honor, ${formatCurrency(0, account.currency)} vault)`,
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
    setHasActiveRun(false);
    setActiveRunId(null);
    setRunHistory([]);
    setLastVerdict(null);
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
    setForfeitModalOpen(false);
    setPendingFastCompletion(null);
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

  const handleExtendTime = useCallback(
    (extraMinutes: number) => {
      const extraSecs = Math.max(60, Math.round(extraMinutes) * 60);
      setChallenge((prev) => {
        const nextTarget = prev.targetSeconds + extraSecs;
        const nextExtended = (prev.extendedSeconds ?? 0) + extraSecs;
        const newCalc = calculateDifficultyAndElo(
          prev.category,
          Math.round(nextTarget / 60),
          {
            taskDescription: prev.taskDescription,
            baselineSeconds: prev.baselineSeconds,
          }
        );
        if (user && user.mode !== 'guest' && activeRunIdRef.current) {
          void updateRunInDb(activeRunIdRef.current, user.id, {
            targetSeconds: nextTarget,
            extendedSeconds: nextExtended,
            difficulty: newCalc.difficulty,
            evaluatedHardnessScore: newCalc.evaluatedHardnessScore,
          });
        }
        return {
          ...prev,
          targetSeconds: nextTarget,
          extendedSeconds: nextExtended,
          difficulty: newCalc.difficulty,
          evaluatedHardnessScore: newCalc.evaluatedHardnessScore,
          hardnessReason: newCalc.hardnessExplanation,
          ratingTier: `${elo} · ${newCalc.difficulty}`,
        };
      });
      showNotice(`Extended target time by +${Math.max(1, Math.round(extraMinutes))}m.`);
    },
    [elo, showNotice, user]
  );

  // Unified Checkpoint & Sling Proof Handler (Mode-Scoped ELO + Multi-Source Media/File)
  const handleCheckInSubmit = useCallback(
    (payload: {
      note: string;
      mediaUrl?: string;
      mediaType?: ProofMediaType;
      fileName?: string;
      mimeType?: string;
      fileSize?: number;
      capturedUtc: string;
    }) => {
      const nextCount = challenge.checkpointsCount + 1;
      const isOnline = challenge.matchMode === 'online';
      const dynamic = calculateDifficultyAndElo(
        challenge.category,
        Math.round(challenge.targetSeconds / 60),
        {
          taskDescription: challenge.taskDescription,
          baselineSeconds: challenge.baselineSeconds,
        }
      );
      const eloGain = isOnline ? dynamic.checkpointBonusElo : 0;
      const nextElo = elo + eloGain;
      const nextHonor = Math.min(100, honor + 1);
      const nextExp = (user?.exp ?? 0) + 30;
      const nextRp = (user?.rp ?? 0) + (isOnline ? 12 : 0);
      const nextLevel = Math.max(1, Math.floor(nextExp / 100) + 1);
      const nextMediaUrl = payload.mediaUrl ?? challenge.proofMediaUrl;
      const nextMediaType = payload.mediaType ?? challenge.proofMediaType;
      const nextFileName = payload.fileName ?? challenge.proofFileName;
      const nextMimeType = payload.mimeType ?? challenge.proofMimeType;
      const nextFileSize = payload.fileSize ?? challenge.proofFileSize;
      const nextTimestampUtc = payload.capturedUtc || challenge.proofTimestampUtc || formatUtcNow();

      setChallenge((prev) => ({
        ...prev,
        checkpointsCount: nextCount,
        proofMediaUrl: nextMediaUrl,
        proofMediaType: nextMediaType,
        proofFileName: nextFileName,
        proofMimeType: nextMimeType,
        proofFileSize: nextFileSize,
        proofTimestampUtc: nextTimestampUtc,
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

      setFeed((prev) => [
        {
          id: `proof-${Date.now()}`,
          kind: 'challenge',
          icon: 'verified',
          title: `Checkpoint & Sling Proof #${nextCount}`,
          description: `${payload.note}${payload.fileName ? ` • ${payload.fileName}` : ''}`,
          mobileDescription: payload.fileName || payload.note,
          tabletDescription: `${payload.note}${payload.fileName ? ` (${payload.fileName})` : ''}`,
          idleLabel: 'Logged',
          mobileIdleLabel: 'Logged',
          settledLabel: 'Proof Stored',
          tabletSettledLabel: 'Stored',
          status: 'settled',
          proofMediaUrl: payload.mediaUrl,
          proofMediaType: payload.mediaType,
          proofFileName: payload.fileName,
          proofTimestampUtc: nextTimestampUtc,
        },
        ...prev.slice(0, 14),
      ]);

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
            checkpointsCount: nextCount,
            proofMediaUrl: nextMediaUrl ?? '',
            proofMediaType: nextMediaType ?? '',
            proofFileName: nextFileName ?? '',
            proofMimeType: nextMimeType ?? '',
            proofFileSize: nextFileSize ?? 0,
          });
        }
      }

      appendAudit({
        type: 'Checkpoint Proof',
        summary: `Checkpoint & Sling Proof #${nextCount}: ${payload.note}${payload.fileName ? ` [${payload.fileName}]` : ''}`,
        amountDelta: 0,
        eloDelta: eloGain,
        honorDelta: 1,
        matchMode: challenge.matchMode,
        proofMediaUrl: payload.mediaUrl ?? '',
        proofMediaType: payload.mediaType ?? '',
        proofFileName: payload.fileName ?? '',
        proofMimeType: payload.mimeType ?? '',
        proofFileSize: payload.fileSize ?? 0,
      });

      showNotice(
        isOnline
          ? `Proof #${nextCount} logged (+${eloGain} ELO, +1 Honor).`
          : `Proof #${nextCount} logged (+1 Honor, +30 EXP).`
      );
    },
    [
      appendAudit,
      challenge.baselineSeconds,
      challenge.category,
      challenge.checkpointsCount,
      challenge.elapsedSeconds,
      challenge.matchMode,
      challenge.proofFileName,
      challenge.proofFileSize,
      challenge.proofMediaType,
      challenge.proofMediaUrl,
      challenge.proofMimeType,
      challenge.proofTimestampUtc,
      challenge.targetSeconds,
      challenge.taskDescription,
      elo,
      honor,
      showNotice,
      user,
    ]
  );

  const finalizeRunCompletion = useCallback(
    (opts: {
      actualSeconds: number;
      baselineSeconds: number;
      communityCount: number;
      communityAvgSeconds: number | null;
      verification?: FastCompletionVerificationPayload;
    }) => {
      const actualSeconds = Math.max(1, opts.actualSeconds);
      const isOnline = challenge.matchMode === 'online';
      const dynamic = calculateDifficultyAndElo(
        challenge.category,
        Math.round(challenge.targetSeconds / 60),
        {
          taskDescription: challenge.taskDescription,
          baselineSeconds: opts.baselineSeconds,
        }
      );
      const effectiveHardness =
        challenge.evaluatedHardnessScore ?? dynamic.evaluatedHardnessScore;

      const finalMediaUrl = opts.verification?.proofMediaUrl ?? challenge.proofMediaUrl ?? '';
      const finalMediaType = opts.verification?.proofMediaType ?? challenge.proofMediaType ?? '';
      const finalFileName = opts.verification?.proofFileName ?? challenge.proofFileName ?? '';
      const finalMimeType = opts.verification?.proofMimeType ?? challenge.proofMimeType ?? '';
      const finalFileSize = opts.verification?.proofFileSize ?? challenge.proofFileSize ?? 0;

      const evalRes = evaluateCompletionVerdict({
        actualSeconds,
        targetSeconds: challenge.targetSeconds,
        baselineSeconds: opts.baselineSeconds,
        extendedSeconds: challenge.extendedSeconds,
        difficulty: challenge.difficulty,
        evaluatedHardnessScore: effectiveHardness,
        taskDescription: challenge.taskDescription,
        category: challenge.category,
        checkpointsCount: challenge.checkpointsCount,
        historicalRuns: runHistory,
        communityCount: opts.communityCount,
        communityAvgSeconds: opts.communityAvgSeconds,
        verificationPassed: opts.verification?.verificationPassed,
        verificationProvided: opts.verification?.verificationProvided,
        quizScorePercent: opts.verification?.quizScorePercent,
        hasProofAttachment: Boolean(finalMediaUrl),
      });

      const eloGain = isOnline
        ? Math.max(2, Math.round(dynamic.eloReward * evalRes.eloMultiplier))
        : 0;
      const stakeRefund = !isOnline && challenge.stakeLocked ? challenge.stakeAmount : 0;
      const nextWallet = walletBalance + stakeRefund;
      const nextElo = elo + eloGain;
      const honorBoost = opts.verification?.verificationPassed ? 3 : 2;
      const nextHonor = Math.min(100, honor + honorBoost);
      const nextExp = (user?.exp ?? 0) + (opts.verification?.verificationPassed ? 85 : 65);
      const nextRp = (user?.rp ?? 0) + (isOnline ? 25 : 0);
      const nextLevel = Math.max(1, Math.floor(nextExp / 100) + 1);

      const completedRecord: RunRecord = {
        id: activeRunIdRef.current || `run-${Date.now()}`,
        title: challenge.title,
        category: challenge.category,
        taskDescription: challenge.taskDescription,
        difficulty: challenge.difficulty,
        evaluatedHardnessScore: effectiveHardness,
        matchMode: challenge.matchMode,
        targetSeconds: challenge.targetSeconds,
        elapsedSeconds: actualSeconds,
        extendedSeconds: challenge.extendedSeconds ?? 0,
        baselineSeconds: opts.baselineSeconds,
        checkpointsCount: challenge.checkpointsCount,
        status: 'completed',
        eloDelta: eloGain,
        honorDelta: honorBoost,
        amountDelta: stakeRefund,
        verdict: evalRes.verdict,
        verdictBreakdown: evalRes.breakdown,
        verificationNotes: opts.verification?.notes || undefined,
        verificationRepoUrl: opts.verification?.repoUrl || undefined,
        verificationQuizScore: opts.verification?.verificationProvided
          ? opts.verification.quizScorePercent
          : undefined,
        verificationPassed: opts.verification?.verificationProvided
          ? opts.verification.verificationPassed
          : undefined,
        proofMediaUrl: finalMediaUrl,
        proofMediaType: finalMediaType,
        proofFileName: finalFileName,
        proofMimeType: finalMimeType,
        proofFileSize: finalFileSize,
        createdAt: new Date().toISOString(),
      };

      const summary = `Completed ${challenge.title} at ${formatDurationShort(actualSeconds)} / ${formatDurationShort(challenge.targetSeconds)} — Verdict: ${evalRes.verdict}${
        isOnline
          ? ` (+${eloGain} ELO)`
          : stakeRefund > 0
            ? ` (${formatCurrency(stakeRefund, currency)} returned)`
            : ''
      }`;

      setChallenge((prev) => ({
        ...prev,
        isRunning: false,
        stakeLocked: false,
        elapsedSeconds: actualSeconds,
        baselineSeconds: opts.baselineSeconds,
        evaluatedHardnessScore: effectiveHardness,
        proofMediaUrl: finalMediaUrl || undefined,
        proofMediaType: (finalMediaType || undefined) as ProofMediaType | undefined,
        proofFileName: finalFileName || undefined,
        proofMimeType: finalMimeType || undefined,
        proofFileSize: finalFileSize || undefined,
      }));
      setHasActiveRun(false);
      setPendingFastCompletion(null);
      setRunHistory((prev) => [completedRecord, ...prev.filter((r) => r.id !== completedRecord.id)]);
      setLastVerdict({
        runTitle: challenge.title,
        verdict: evalRes.verdict,
        breakdown: evalRes.breakdown,
        actualSeconds,
        targetSeconds: challenge.targetSeconds,
        baselineSeconds: opts.baselineSeconds,
        difficulty: challenge.difficulty,
        evaluatedHardnessScore: effectiveHardness,
        matchMode: challenge.matchMode,
        eloDelta: eloGain,
      });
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

      const hadDbRun = Boolean(activeRunIdRef.current);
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
            eventType: 'Completed Run',
            summary,
            taskDescription: challenge.taskDescription ?? '',
            difficulty: challenge.difficulty,
            evaluatedHardnessScore: effectiveHardness,
            elapsedSeconds: actualSeconds,
            targetSeconds: challenge.targetSeconds,
            extendedSeconds: challenge.extendedSeconds ?? 0,
            baselineSeconds: opts.baselineSeconds,
            checkpointsCount: challenge.checkpointsCount,
            stakeLocked: false,
            eloDelta: eloGain,
            honorDelta: honorBoost,
            amountDelta: stakeRefund,
            verdict: evalRes.verdict,
            verdictBreakdown: evalRes.breakdown,
            verificationNotes: opts.verification?.notes ?? '',
            verificationRepoUrl: opts.verification?.repoUrl ?? '',
            verificationQuizScore: opts.verification?.verificationProvided
              ? opts.verification.quizScorePercent
              : undefined,
            verificationPassed: opts.verification?.verificationProvided
              ? opts.verification.verificationPassed
              : undefined,
            proofMediaUrl: finalMediaUrl,
            proofMediaType: finalMediaType,
            proofFileName: finalFileName,
            proofMimeType: finalMimeType,
            proofFileSize: finalFileSize,
          });
          setActiveRunId(null);
        }
      }

      appendAudit(
        {
          type: 'Completed Run',
          summary,
          amountDelta: stakeRefund,
          eloDelta: eloGain,
          honorDelta: honorBoost,
          matchMode: challenge.matchMode,
          verdict: evalRes.verdict,
          verdictBreakdown: evalRes.breakdown,
          proofMediaUrl: finalMediaUrl,
          proofMediaType: finalMediaType,
          proofFileName: finalFileName,
          proofMimeType: finalMimeType,
          proofFileSize: finalFileSize,
        },
        {
          status: 'completed',
          taskDescription: challenge.taskDescription,
          evaluatedHardnessScore: effectiveHardness,
          extendedSeconds: challenge.extendedSeconds ?? 0,
          elapsedSeconds: actualSeconds,
          stakeLocked: false,
          baselineSeconds: opts.baselineSeconds,
          verdict: evalRes.verdict,
          verdictBreakdown: evalRes.breakdown,
          verificationNotes: opts.verification?.notes,
          verificationRepoUrl: opts.verification?.repoUrl,
          verificationQuizScore: opts.verification?.verificationProvided
            ? opts.verification.quizScorePercent
            : undefined,
          verificationPassed: opts.verification?.verificationProvided
            ? opts.verification.verificationPassed
            : undefined,
          skipDbInsert: hadDbRun,
        }
      );
      showNotice(`Run completed at ${formatDurationShort(actualSeconds)} — Verdict: ${evalRes.verdict}!`);
    },
    [
      appendAudit,
      challenge,
      currency,
      elo,
      honor,
      runHistory,
      showNotice,
      user,
      walletBalance,
    ]
  );

  // Complete Run: checks topic baseline; prompts verification if fast, else records completion & verdict
  const handleCompleteRun = useCallback(() => {
    const actualSeconds = Math.max(1, challenge.elapsedSeconds);
    void fetchTopicBaselineFromDb(challenge.category)
      .catch(() => ({ communityCount: 0, communityAvgSeconds: null }))
      .then((community) => {
        const baselineStats = computeTopicBaseline({
          category: challenge.category,
          communityCount: community.communityCount,
          communityAvgSeconds: community.communityAvgSeconds,
          localRuns: runHistory,
        });
        const effectiveBaseline = challenge.baselineSeconds ?? baselineStats.blendedBaselineSeconds;

        if (
          isFastCompletion({
            actualSeconds,
            targetSeconds: challenge.targetSeconds,
            baselineSeconds: effectiveBaseline,
          })
        ) {
          setChallenge((prev) => ({ ...prev, isRunning: false }));
          setPendingFastCompletion({
            actualSeconds,
            targetSeconds: challenge.targetSeconds,
            baselineSeconds: effectiveBaseline,
            baselineSourceLabel: baselineStats.sourceLabel,
            communityCount: baselineStats.communityCount,
            communityAvgSeconds: baselineStats.communityAvgSeconds,
          });
          return;
        }

        finalizeRunCompletion({
          actualSeconds,
          baselineSeconds: effectiveBaseline,
          communityCount: baselineStats.communityCount,
          communityAvgSeconds: baselineStats.communityAvgSeconds,
        });
      });
  }, [
    challenge.baselineSeconds,
    challenge.category,
    challenge.elapsedSeconds,
    challenge.targetSeconds,
    finalizeRunCompletion,
    runHistory,
  ]);

  // Forfeit with Reflection: preserves ACTUAL elapsed time, stores reason + advice + reminder
  const handleConfirmForfeit = useCallback(
    (payload: { reason: string; advice: string; retryReminderActive: boolean }) => {
      const actualSeconds = Math.max(0, challenge.elapsedSeconds);
      const isOnline = challenge.matchMode === 'online';
      const dynamic = calculateDifficultyAndElo(
        challenge.category,
        Math.round(challenge.targetSeconds / 60),
        {
          taskDescription: challenge.taskDescription,
          baselineSeconds: challenge.baselineSeconds,
        }
      );
      const effectiveHardness =
        challenge.evaluatedHardnessScore ?? dynamic.evaluatedHardnessScore;
      const eloPenalty = isOnline ? dynamic.eloPenalty : 0;
      const lostStake = !isOnline && challenge.stakeLocked ? challenge.stakeAmount : 0;

      const nextHonor = Math.max(0, honor - 3);
      const nextAccuracy = Math.max(0, accuracy - 4);
      const nextElo = Math.max(800, elo - eloPenalty);

      const forfeitedRecord: RunRecord = {
        id: activeRunIdRef.current || `forfeit-${Date.now()}`,
        title: challenge.title,
        category: challenge.category,
        taskDescription: challenge.taskDescription,
        difficulty: challenge.difficulty,
        evaluatedHardnessScore: effectiveHardness,
        matchMode: challenge.matchMode,
        targetSeconds: challenge.targetSeconds,
        elapsedSeconds: actualSeconds,
        extendedSeconds: challenge.extendedSeconds ?? 0,
        checkpointsCount: challenge.checkpointsCount,
        status: 'forfeited',
        eloDelta: -eloPenalty,
        honorDelta: -3,
        amountDelta: -lostStake,
        forfeitReason: payload.reason,
        forfeitAdvice: payload.advice,
        retryReminderActive: payload.retryReminderActive,
        proofMediaUrl: challenge.proofMediaUrl ?? '',
        proofMediaType: challenge.proofMediaType ?? '',
        proofFileName: challenge.proofFileName ?? '',
        proofMimeType: challenge.proofMimeType ?? '',
        proofFileSize: challenge.proofFileSize ?? 0,
        createdAt: new Date().toISOString(),
      };

      const summary = `Forfeited ${challenge.title} at ${formatDurationShort(actualSeconds)} / ${formatDurationShort(challenge.targetSeconds)} — ${payload.reason}`;

      setChallenge((prev) => ({
        ...prev,
        elapsedSeconds: actualSeconds,
        isRunning: false,
        forfeited: true,
        stakeLocked: false,
      }));
      setHasActiveRun(false);
      setRunHistory((prev) => [forfeitedRecord, ...prev.filter((r) => r.id !== forfeitedRecord.id)]);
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

      const hadDbRun = Boolean(activeRunIdRef.current);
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
            eventType: 'Forfeit',
            summary,
            taskDescription: challenge.taskDescription ?? '',
            difficulty: challenge.difficulty,
            evaluatedHardnessScore: effectiveHardness,
            elapsedSeconds: actualSeconds,
            targetSeconds: challenge.targetSeconds,
            extendedSeconds: challenge.extendedSeconds ?? 0,
            stakeLocked: false,
            eloDelta: -eloPenalty,
            honorDelta: -3,
            amountDelta: -lostStake,
            forfeitReason: payload.reason,
            forfeitAdvice: payload.advice,
            retryReminderActive: payload.retryReminderActive,
            proofMediaUrl: challenge.proofMediaUrl ?? '',
            proofMediaType: challenge.proofMediaType ?? '',
            proofFileName: challenge.proofFileName ?? '',
            proofMimeType: challenge.proofMimeType ?? '',
            proofFileSize: challenge.proofFileSize ?? 0,
          });
          setActiveRunId(null);
        }
      }

      appendAudit(
        {
          type: 'Forfeit',
          summary,
          amountDelta: -lostStake,
          eloDelta: -eloPenalty,
          honorDelta: -3,
          matchMode: challenge.matchMode,
          forfeitReason: payload.reason,
          forfeitAdvice: payload.advice,
          retryReminderActive: payload.retryReminderActive,
          proofMediaUrl: challenge.proofMediaUrl ?? '',
          proofMediaType: challenge.proofMediaType ?? '',
          proofFileName: challenge.proofFileName ?? '',
          proofMimeType: challenge.proofMimeType ?? '',
          proofFileSize: challenge.proofFileSize ?? 0,
        },
        {
          status: 'forfeited',
          taskDescription: challenge.taskDescription,
          evaluatedHardnessScore: effectiveHardness,
          extendedSeconds: challenge.extendedSeconds ?? 0,
          elapsedSeconds: actualSeconds,
          stakeLocked: false,
          forfeitReason: payload.reason,
          forfeitAdvice: payload.advice,
          retryReminderActive: payload.retryReminderActive,
          skipDbInsert: hadDbRun,
        }
      );

      showNotice(
        `Forfeit logged at ${formatDurationShort(actualSeconds)}.${
          payload.retryReminderActive ? ' Retry reminder saved.' : ''
        }`
      );
    },
    [accuracy, appendAudit, challenge, elo, honor, showNotice, user]
  );

  const handleDeleteForfeitRun = useCallback(
    (runId: string) => {
      setRunHistory((prev) => prev.filter((r) => r.id !== runId));
      if (user && user.mode !== 'guest') {
        void deleteRunInDb(runId, user.id);
      }
      showNotice('Saved forfeit entry deleted.');
    },
    [showNotice, user]
  );

  const handleChangeStakeAmount = useCallback((nextAmount: number) => {
    setChallenge((prev) =>
      prev.stakeLocked || prev.matchMode === 'online'
        ? prev
        : { ...prev, stakeAmount: nextAmount }
    );
  }, []);

  const handleToggleStake = useCallback(
    (nextLocked: boolean) => {
      if (challenge.matchMode === 'online') {
        showNotice('Monetary stakes are disabled in Online Ranked mode.');
        return;
      }
      if (nextLocked === challenge.stakeLocked) return;
      if (nextLocked && walletBalance < challenge.stakeAmount) {
        showNotice(
          `Vault balance (${formatCurrency(walletBalance, currency)}) is below your stake — add funds in Audit to lock.`
        );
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

      const formattedStake = formatCurrency(challenge.stakeAmount, currency);
      appendAudit({
        type: 'Escrow Lock',
        summary: nextLocked
          ? `Locked ${formattedStake} personal vault stake for ${challenge.title}`
          : `Released ${formattedStake} personal stake back to vault`,
        amountDelta: nextLocked ? -challenge.stakeAmount : challenge.stakeAmount,
        eloDelta: 0,
        honorDelta: 0,
        matchMode: 'personal',
      });
      showNotice(
        nextLocked
          ? `${formattedStake} personal stake locked for sprint.`
          : `${formattedStake} released back to your personal vault.`
      );
    },
    [
      appendAudit,
      challenge.matchMode,
      challenge.stakeAmount,
      challenge.stakeLocked,
      challenge.title,
      currency,
      showNotice,
      user,
      walletBalance,
    ]
  );

  const handleAddVaultFunds = useCallback(
    (amount: number) => {
      const nextWallet = walletBalance + amount;
      setWalletBalance(nextWallet);
      setUser((prev) => (prev ? { ...prev, walletBalance: nextWallet } : prev));

      if (user && user.mode !== 'guest') {
        void updateUserProfileInDb(user.id, { walletBalance: nextWallet });
      }

      const formatted = formatCurrency(amount, currency);
      appendAudit({
        type: 'Escrow Lock',
        summary: `Added ${formatted} to personal savings vault`,
        amountDelta: amount,
        eloDelta: 0,
        honorDelta: 0,
        matchMode: 'personal',
      });
      showNotice(`Added ${formatted} to personal vault.`);
    },
    [appendAudit, currency, showNotice, user, walletBalance]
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
      taskDescription?: string;
      category: string;
      durationMinutes: number;
      stakeAmount: number;
      difficulty: DifficultyTier;
      evaluatedHardnessScore?: number;
      matchMode?: MatchMode;
      saveAsBlueprint?: boolean;
    }) => {
      const mode: MatchMode = data.matchMode === 'online' ? 'online' : 'personal';
      const safeStake = mode === 'personal' ? Math.max(0, data.stakeAmount) : 0;
      const cleanDescription = data.taskDescription?.trim() || undefined;
      const initialBaseline = computeTopicBaseline({
        category: data.category,
        localRuns: runHistory,
      });
      const dynamic = calculateDifficultyAndElo(data.category, data.durationMinutes, {
        taskDescription: cleanDescription,
        baselineSeconds: initialBaseline.blendedBaselineSeconds,
      });
      const effectiveDifficulty = dynamic.difficulty;
      const effectiveHardness =
        data.evaluatedHardnessScore ?? dynamic.evaluatedHardnessScore;

      const nextChallenge: Challenge = {
        id: `chal-${Date.now()}`,
        title: data.title,
        taskDescription: cleanDescription,
        category: data.category,
        ratingTier: `${elo} · ${effectiveDifficulty}`,
        difficulty: effectiveDifficulty,
        evaluatedHardnessScore: effectiveHardness,
        hardnessReason: dynamic.hardnessExplanation,
        levelBadge: user ? `Level ${user.level} · ${user.exp} EXP` : 'Level 1 · 0 EXP',
        matchMode: mode,
        targetSeconds: data.durationMinutes * 60,
        elapsedSeconds: 0,
        extendedSeconds: 0,
        baselineSeconds: initialBaseline.blendedBaselineSeconds,
        ghostPacePercent: 75,
        stakeAmount: safeStake,
        stakeLocked: false,
        isRunning: true,
        forfeited: false,
        checkpointsCount: 0,
      };
      setChallenge(nextChallenge);
      setHasActiveRun(true);
      setLastVerdict(null);
      setPendingFastCompletion(null);

      if (data.saveAsBlueprint) {
        const bpDraft: Omit<BlueprintItem, 'id'> = {
          title: data.title,
          category: data.category,
          eloRequirement: 1000,
          difficulty: effectiveDifficulty,
          durationMinutes: data.durationMinutes,
          defaultStake: 0,
          trackType: 'Track 1 Checkpoint & Sling Proof',
          completionRate: '100%',
          description:
            cleanDescription ||
            `Custom ${data.durationMinutes}-minute ${effectiveDifficulty} sprint in ${data.category}.`,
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
          summary: `Started ${mode === 'online' ? 'Online Ranked' : 'Personal'} sprint: ${data.title} (${data.durationMinutes}m · ${effectiveHardness}/100 ${effectiveDifficulty}${
            safeStake > 0 ? ` · ${formatCurrency(safeStake, currency)}` : ''
          })`,
          amountDelta: 0,
          eloDelta: 0,
          honorDelta: 0,
          matchMode: mode,
        },
        {
          ...nextChallenge,
          status: 'active',
        }
      );
      handleSelectTab('Arena');
      showNotice(`Launched "${data.title}" (${mode === 'online' ? 'Online Ranked' : 'Personal'}) in Arena.`);
    },
    [appendAudit, currency, elo, handleSelectTab, runHistory, showNotice, user]
  );

  const handleRetryRun = useCallback(
    (run: RunRecord) => {
      setRunHistory((prev) =>
        prev.map((r) => (r.id === run.id ? { ...r, retryReminderActive: false } : r))
      );
      if (user && user.mode !== 'guest') {
        void updateRunInDb(run.id, user.id, { retryReminderActive: false });
      }
      const mins = Math.max(5, Math.round(run.targetSeconds / 60));
      const dyn = calculateDifficultyAndElo(run.category, mins, {
        taskDescription: run.taskDescription,
        baselineSeconds: run.baselineSeconds,
      });
      handleCreateChallenge({
        title: run.title,
        taskDescription: run.taskDescription,
        category: run.category,
        durationMinutes: mins,
        stakeAmount: 0,
        difficulty: dyn.difficulty,
        evaluatedHardnessScore: dyn.evaluatedHardnessScore,
        matchMode: run.matchMode,
      });
    },
    [handleCreateChallenge, user]
  );

  const handleLaunchBlueprint = useCallback(
    (bp: BlueprintItem) => {
      const dyn = calculateDifficultyAndElo(bp.category, bp.durationMinutes, {
        taskDescription: bp.description,
      });
      handleCreateChallenge({
        title: bp.title,
        taskDescription: bp.description,
        category: bp.category,
        durationMinutes: bp.durationMinutes,
        stakeAmount: 0,
        difficulty: dyn.difficulty,
        evaluatedHardnessScore: dyn.evaluatedHardnessScore,
        matchMode: 'online',
      });
    },
    [handleCreateChallenge]
  );

  // Profile & Friends Persistence Callbacks
  const handleUpdateProfile = useCallback(
    async (patch: {
      displayName: string;
      username: string;
      bio: string;
      currency?: CurrencyCode;
    }) => {
      if (!user) return { ok: false, error: 'Not signed in.' };
      if (user.mode !== 'guest') {
        const res = await updateUserProfileInDb(user.id, patch);
        if (!res.ok) return res;
      }
      setUser((prev) => (prev ? { ...prev, ...patch } : prev));
      showNotice('Profile & currency preference saved.');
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
      difficulty: DifficultyTier;
      durationMinutes: number;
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

  // Synchronized Room Timer & Unanimous Pause Callbacks
  const handleStartOrResumeRoomTimer = useCallback(
    async (roomId: string) => {
      if (!user || user.mode === 'guest') return;
      const res = await startOrResumeRoomTimerInDb(roomId);
      if (!res.ok) {
        showNotice(res.error || 'Could not start shared timer.');
        return;
      }
      await refreshActiveRoomState(roomId, user.id);
      showNotice('Synchronized room timer running across all members.');
    },
    [refreshActiveRoomState, showNotice, user]
  );

  const handleVoteRoomPause = useCallback(
    async (roomId: string, vote: boolean) => {
      if (!user || user.mode === 'guest') return;
      const res = await voteRoomPauseInDb(roomId, vote);
      if (!res.ok) {
        showNotice(res.error || 'Could not submit pause vote.');
        return;
      }
      await refreshActiveRoomState(roomId, user.id);
      if (res.paused) {
        showNotice('Unanimous agreement reached — shared room timer paused.');
      } else if (vote) {
        const remaining = Math.max(0, (res.totalMembers ?? 0) - (res.yesVotes ?? 0));
        showNotice(
          `Pause vote recorded (${res.yesVotes}/${res.totalMembers}). ${remaining} more needed.`
        );
      } else {
        showNotice('Pause vote withdrawn.');
      }
    },
    [refreshActiveRoomState, showNotice, user]
  );

  const handleExtendRoomTimer = useCallback(
    async (roomId: string, extraMinutes: number) => {
      if (!user || user.mode === 'guest') return;
      const res = await extendRoomTimerInDb(roomId, extraMinutes * 60);
      if (!res.ok) {
        showNotice(res.error || 'Could not extend room timer.');
        return;
      }
      await refreshActiveRoomState(roomId, user.id);
      showNotice(`Extended room timer by +${extraMinutes}m.`);
    },
    [refreshActiveRoomState, showNotice, user]
  );

  const handleResetRoomTimer = useCallback(
    async (roomId: string) => {
      if (!user || user.mode === 'guest') return;
      const res = await resetRoomTimerInDb(roomId);
      if (!res.ok) {
        showNotice(res.error || 'Could not reset room timer.');
        return;
      }
      await refreshActiveRoomState(roomId, user.id);
      showNotice('Synchronized room timer reset to 00:00.');
    },
    [refreshActiveRoomState, showNotice, user]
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
        matchMode: 'online',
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
        matchMode: 'online',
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
        stakeAmount: 0,
        difficulty: invite.difficulty,
        matchMode: 'online',
      });
    },
    [handleCreateChallenge]
  );

  const handleRestoreInvites = useCallback(() => {
    setRoomInvites(SAMPLE_ROOM_INVITES);
    showNotice('Sample room invite tickets loaded.');
  }, [showNotice]);

  const pendingInvitesCount = roomInvites.filter((i) => i.status === 'pending').length;
  const totalNotificationsBadge = pendingInvitesCount + incomingFriendRequestsCount;

  const handleChangeGlassStyle = useCallback(
    (next: GlassStyle) => {
      setGlassStyle(next);
      const label =
        next === 'liquid' ? 'Liquid Glass' : next === 'ice' ? 'Ice Glass' : 'Classic Matte';
      showNotice(`Surface switched to ${label}.`);
    },
    [showNotice]
  );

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
            onToggleTheme={handleToggleTheme}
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
            onToggleTheme={handleToggleTheme}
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
              onToggleTheme={handleToggleTheme}
              elo={elo}
              honor={honor}
              walletBalance={walletBalance}
              stakeLocked={challenge.matchMode === 'personal' && challenge.stakeLocked}
              pendingInvitesCount={totalNotificationsBadge}
              onSignOut={handleSignOut}
            />

            <main className="max-w-7xl w-full mx-auto px-gutter-md md:px-gutter-lg lg:px-gutter-xl pt-gutter-md md:pt-gutter-lg lg:pt-gutter-xl pb-28 flex-1 flex flex-col gap-gutter-md lg:gap-gutter-lg">
              {activeTab === 'Dashboard' && (
                <DashboardView
                  theme={theme}
                  glassStyle={glassStyle}
                  tierLabel={user.tierLabel}
                  challenge={challenge}
                  hasActiveRun={hasActiveRun}
                  elo={elo}
                  honor={honor}
                  accuracy={accuracy}
                  walletBalance={walletBalance}
                  currency={currency}
                  rooms={roomSeats}
                  publicRoomsCount={publicRooms.length}
                  blueprints={allBlueprints}
                  reviews={reviews}
                  invites={roomInvites}
                  incomingFriendRequestsCount={incomingFriendRequestsCount}
                  forfeitReminders={forfeitReminders}
                  auditEntries={auditEntries}
                  onNavigateTab={handleSelectTab}
                  onOpenNewChallenge={() => setNewChallengeOpen(true)}
                  onRetryRun={handleRetryRun}
                  onDeleteForfeitRun={handleDeleteForfeitRun}
                />
              )}

              {activeTab === 'Arena' && (
                <ArenaView
                  user={user}
                  theme={theme}
                  challenge={challenge}
                  hasActiveRun={hasActiveRun}
                  blueprints={allBlueprints}
                  forfeitLogs={forfeitLogs}
                  historicalRuns={runHistory}
                  lastVerdict={lastVerdict}
                  feed={feed}
                  elo={elo}
                  honor={honor}
                  accuracy={accuracy}
                  walletBalance={walletBalance}
                  currency={currency}
                  utcClock={utcClock}
                  onLaunchConfiguredRun={(data) => handleCreateChallenge(data)}
                  onOpenNewChallenge={() => setNewChallengeOpen(true)}
                  onOpenCheckIn={() => setCheckInOpen(true)}
                  onToggleDialRun={handleToggleDialRun}
                  onExtendTime={handleExtendTime}
                  onCompleteRun={handleCompleteRun}
                  onOpenForfeitModal={() => setForfeitModalOpen(true)}
                  onRetryForfeit={handleRetryRun}
                  onDeleteForfeit={handleDeleteForfeitRun}
                  onDismissVerdict={() => setLastVerdict(null)}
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
                  currentUserId={user.id}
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
                  onStartOrResumeRoomTimer={handleStartOrResumeRoomTimer}
                  onVoteRoomPause={handleVoteRoomPause}
                  onExtendRoomTimer={handleExtendRoomTimer}
                  onResetRoomTimer={handleResetRoomTimer}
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
                  runHistory={runHistory}
                  walletBalance={walletBalance}
                  escrowLocked={
                    challenge.matchMode === 'personal' && challenge.stakeLocked
                      ? challenge.stakeAmount
                      : 0
                  }
                  currency={currency}
                  onAddVaultFunds={handleAddVaultFunds}
                  onRetryRun={handleRetryRun}
                  onDeleteForfeitRun={handleDeleteForfeitRun}
                />
              )}

              {activeTab === 'Notifications' && (
                <NotificationsView
                  theme={theme}
                  currentUserId={user.id}
                  invites={roomInvites}
                  friendships={friendships}
                  feed={feed}
                  auditEntries={auditEntries}
                  onAcceptInvite={handleAcceptInvite}
                  onDismissInvite={handleDismissInvite}
                  onLaunchAcceptedInvite={handleLaunchAcceptedInvite}
                  onRestoreInvites={handleRestoreInvites}
                  onRespondFriendRequest={handleRespondFriendRequest}
                  onRemoveFriendship={handleRemoveFriendship}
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
        walletBalance={walletBalance}
        currency={currency}
        historicalRuns={runHistory}
        onClose={() => setNewChallengeOpen(false)}
        onCreate={handleCreateChallenge}
      />

      <CheckInModal
        open={checkInOpen}
        userId={user?.id ?? 'guest'}
        challengeTitle={challenge.title}
        utcClock={utcClock}
        checkpointNumber={challenge.checkpointsCount + 1}
        onClose={() => setCheckInOpen(false)}
        onSubmitProof={handleCheckInSubmit}
      />

      <ForfeitModal
        open={forfeitModalOpen}
        challengeTitle={challenge.title}
        taskDescription={challenge.taskDescription}
        category={challenge.category}
        difficulty={challenge.difficulty}
        evaluatedHardnessScore={challenge.evaluatedHardnessScore}
        elapsedSeconds={challenge.elapsedSeconds}
        targetSeconds={challenge.targetSeconds}
        baselineSeconds={challenge.baselineSeconds}
        checkpointsCount={challenge.checkpointsCount}
        onClose={() => setForfeitModalOpen(false)}
        onConfirmForfeit={handleConfirmForfeit}
      />

      <FastCompletionVerifyModal
        open={Boolean(pendingFastCompletion)}
        userId={user?.id ?? 'guest'}
        challengeTitle={challenge.title}
        category={challenge.category}
        actualSeconds={pendingFastCompletion?.actualSeconds ?? challenge.elapsedSeconds}
        targetSeconds={pendingFastCompletion?.targetSeconds ?? challenge.targetSeconds}
        baselineSeconds={
          pendingFastCompletion?.baselineSeconds ??
          challenge.baselineSeconds ??
          challenge.targetSeconds
        }
        baselineSourceLabel={
          pendingFastCompletion?.baselineSourceLabel ?? 'Topic baseline verification'
        }
        hasExistingProof={Boolean(challenge.proofMediaUrl)}
        onClose={() => setPendingFastCompletion(null)}
        onComplete={(verification) => {
          if (!pendingFastCompletion) return;
          finalizeRunCompletion({
            actualSeconds: pendingFastCompletion.actualSeconds,
            baselineSeconds: pendingFastCompletion.baselineSeconds,
            communityCount: pendingFastCompletion.communityCount,
            communityAvgSeconds: pendingFastCompletion.communityAvgSeconds,
            verification,
          });
        }}
      />
    </div>
  );
}
