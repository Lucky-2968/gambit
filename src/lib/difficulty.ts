import {
  ChessVerdict,
  DifficultyTier,
  RunRecord,
  TopicBaselineStats,
} from '../types';

export interface TopicWeightInfo {
  label: string;
  weight: number;
  baselineMinutes: number;
}

export const TOPIC_CATEGORIES: TopicWeightInfo[] = [
  { label: 'DEEP WORK', weight: 1.0, baselineMinutes: 30 },
  { label: 'STUDY & EXAM PREP', weight: 1.08, baselineMinutes: 45 },
  { label: 'CREATIVE BUILD', weight: 1.05, baselineMinutes: 40 },
  { label: 'RESEARCH & WRITING', weight: 1.15, baselineMinutes: 50 },
  { label: 'FITNESS & DISCIPLINE', weight: 1.15, baselineMinutes: 35 },
  { label: 'TECH & ENGINEERING', weight: 1.25, baselineMinutes: 45 },
  { label: 'ALGORITHMS & MATH', weight: 1.3, baselineMinutes: 40 },
  { label: 'FINTECH SYSTEMS', weight: 1.35, baselineMinutes: 55 },
  { label: 'SYSTEMS ARCHITECTURE', weight: 1.4, baselineMinutes: 60 },
  { label: 'LOW-LATENCY CORE', weight: 1.45, baselineMinutes: 50 },
];

export type VerificationTrack = 'software' | 'studies' | 'general';

export interface VerificationMcqItem {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

export function normalizeVerdictLabel(raw?: string | null): ChessVerdict | '' {
  switch ((raw || '').trim()) {
    case 'Mythical':
      return 'Mythical';
    case 'Brilliant':
      return 'Brilliant';
    case 'Great':
      return 'Great';
    case 'Good':
    case 'Solid':
      return 'Good';
    case 'Nice':
      return 'Nice';
    case 'Inaccurate':
    case 'Inaccuracy':
    case 'Mistake':
      return 'Inaccurate';
    case 'Blunder':
      return 'Blunder';
    default:
      return '';
  }
}

export function resolveTopicWeight(category: string): number {
  const normalized = category.trim().toUpperCase();
  const exact = TOPIC_CATEGORIES.find((t) => t.label === normalized);
  if (exact) return exact.weight;

  if (
    normalized.includes('SYSTEM') ||
    normalized.includes('LATENCY') ||
    normalized.includes('KERNEL') ||
    normalized.includes('CRYPTO') ||
    normalized.includes('DISTRIBUTED') ||
    normalized.includes('COMPILER') ||
    normalized.includes('RUST')
  ) {
    return 1.4;
  }
  if (
    normalized.includes('ALGO') ||
    normalized.includes('MATH') ||
    normalized.includes('ENGINEERING') ||
    normalized.includes('SOFTWARE') ||
    normalized.includes('TECH') ||
    normalized.includes('FINTECH') ||
    normalized.includes('BACKEND') ||
    normalized.includes('FULLSTACK') ||
    normalized.includes('CODING')
  ) {
    return 1.25;
  }
  if (
    normalized.includes('RESEARCH') ||
    normalized.includes('WRITING') ||
    normalized.includes('STUDY') ||
    normalized.includes('EXAM') ||
    normalized.includes('THESIS')
  ) {
    return 1.15;
  }
  if (normalized.includes('FITNESS') || normalized.includes('DISCIPLINE')) {
    return 1.15;
  }
  return 1.05;
}

export function getCommonTopicBaselineSeconds(category: string): number {
  const normalized = category.trim().toUpperCase();
  const exact = TOPIC_CATEGORIES.find((t) => t.label === normalized);
  if (exact) return exact.baselineMinutes * 60;

  if (
    normalized.includes('SYSTEM') ||
    normalized.includes('ARCHITECTURE') ||
    normalized.includes('DISTRIBUTED') ||
    normalized.includes('COMPILER')
  ) {
    return 60 * 60;
  }
  if (
    normalized.includes('FINTECH') ||
    normalized.includes('LATENCY') ||
    normalized.includes('KERNEL')
  ) {
    return 50 * 60;
  }
  if (
    normalized.includes('TECH') ||
    normalized.includes('SOFTWARE') ||
    normalized.includes('ENGINEERING') ||
    normalized.includes('CODING') ||
    normalized.includes('STUDY') ||
    normalized.includes('EXAM') ||
    normalized.includes('RESEARCH')
  ) {
    return 45 * 60;
  }
  if (normalized.includes('ALGO') || normalized.includes('MATH') || normalized.includes('CREATIVE')) {
    return 40 * 60;
  }
  if (normalized.includes('FITNESS')) {
    return 35 * 60;
  }
  return 30 * 60;
}

export function computeTopicBaseline(params: {
  category: string;
  communityCount?: number;
  communityAvgSeconds?: number | null;
  localRuns?: RunRecord[];
}): TopicBaselineStats {
  const normalizedCat = params.category.trim().toUpperCase() || 'DEEP WORK';
  const commonBaselineSeconds = getCommonTopicBaselineSeconds(normalizedCat);

  const localCompleted = (params.localRuns ?? []).filter(
    (r) =>
      r.status === 'completed' &&
      r.elapsedSeconds >= 60 &&
      r.category.trim().toUpperCase() === normalizedCat
  );

  const localCount = localCompleted.length;
  const localAvg =
    localCount > 0
      ? localCompleted.reduce((acc, r) => acc + r.elapsedSeconds, 0) / localCount
      : 0;

  const remoteCount = Math.max(0, Math.round(params.communityCount ?? 0));
  const remoteAvg =
    remoteCount > 0 && params.communityAvgSeconds && params.communityAvgSeconds > 0
      ? params.communityAvgSeconds
      : 0;

  const combinedCount = remoteCount > 0 ? remoteCount : localCount;
  const combinedHistoricalAvg = remoteCount > 0 ? remoteAvg : localAvg;

  // Smooth Bayesian-style blend: starts at common baseline and shifts toward historical average (up to 85% weight)
  const historyWeight =
    combinedCount > 0 && combinedHistoricalAvg > 0
      ? Math.min(0.85, combinedCount / (combinedCount + 4))
      : 0;

  const blendedBaselineSeconds = Math.max(
    300,
    Math.round(
      commonBaselineSeconds * (1 - historyWeight) + combinedHistoricalAvg * historyWeight
    )
  );

  const sourceLabel =
    combinedCount > 0
      ? `Blended from ${combinedCount} completed run${combinedCount === 1 ? '' : 's'} + ${Math.round(
          commonBaselineSeconds / 60
        )}m topic baseline`
      : `Common-knowledge baseline (${Math.round(commonBaselineSeconds / 60)}m default for ${normalizedCat})`;

  return {
    category: normalizedCat,
    communityCount: combinedCount,
    communityAvgSeconds: combinedCount > 0 ? Math.round(combinedHistoricalAvg) : null,
    commonBaselineSeconds,
    blendedBaselineSeconds,
    sourceLabel,
  };
}

export interface TaskDescriptionScopeAnalysis {
  scopeScore: number;
  expectedMinutesForScope: number;
  signals: string[];
  hasClearDeliverables: boolean;
  isLowSpecificity: boolean;
}

const DELIVERABLE_VERBS_RE =
  /\b(implement|build|create|design|write|solve|prove|derive|debug|fix|refactor|test|verify|benchmark|deploy|integrate|migrate|document|summarize|review|optimize|ship|audit|analyze)\b/gi;

const SYSTEMS_CONCURRENCY_RE =
  /\b(distributed|consensus|raft|paxos|lock[- ]?free|atomic|concurrency|thread|kernel|allocator|ring buffer|cache[- ]?line|low[- ]?latency|matching engine|scheduler|compiler|parser|bytecode|state machine|sharding|replication)\b/i;

const ARCHITECTURE_BACKEND_RE =
  /\b(architecture|schema|migration|postgres|supabase|rls|auth|oauth|api|webhook|pipeline|queue|streaming|realtime|websocket|indexer|encryption|security|protocol|microservice)\b/i;

const ALGORITHMS_MATH_RE =
  /\b(algorithm|dynamic programming|graph|proof|theorem|derive|derivation|integral|matrix|linear algebra|probability|optimization|complexity|differential|bayesian|combinatorics|calculus)\b/i;

const DEBUGGING_VERIFICATION_RE =
  /\b(debug|root[- ]?cause|race condition|memory leak|refactor|benchmark|profile|load test|unit test|integration test|e2e|typecheck|zero errors|regression|deterministic|replay)\b/i;

const STUDY_SYNTHESIS_RE =
  /\b(chapter|paper|lecture|problem set|flashcard|active recall|mock exam|past paper|essay|thesis|literature review|synthesis|case study|citations|workbook)\b/i;

const CONCRETE_OUTPUT_RE =
  /\b(repo|commit|pr|pull request|endpoint|module|component|test|tests|suite|notes|diagram|report|deck|script|query|table|function|class|page|checkpoint|deliverable|build)\b/i;

export function evaluateTaskDescriptionScope(
  taskDescription: string,
  category: string,
  baselineSeconds?: number
): TaskDescriptionScopeAnalysis {
  const normalizedCat = category.trim().toUpperCase() || 'DEEP WORK';
  const topicWeight = resolveTopicWeight(normalizedCat);
  const baseTopicMinutes = Math.max(
    10,
    Math.round((baselineSeconds ?? getCommonTopicBaselineSeconds(normalizedCat)) / 60)
  );

  const trimmed = (taskDescription || '').trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  const signals: string[] = [];

  // 1. Base topic weight contribution (12 to 32 pts)
  let rawScope = Math.round((topicWeight - 1.0) * 44) + 12;
  if (topicWeight >= 1.3) {
    signals.push('high-rigor domain');
  }

  // 2. Depth & domain complexity keywords in description (up to ~28 pts)
  let depthPoints = 0;
  if (SYSTEMS_CONCURRENCY_RE.test(trimmed)) {
    depthPoints += 10;
    signals.push('systems/concurrency depth');
  }
  if (ARCHITECTURE_BACKEND_RE.test(trimmed)) {
    depthPoints += 7;
    signals.push('architecture/data modeling');
  }
  if (ALGORITHMS_MATH_RE.test(trimmed)) {
    depthPoints += 8;
    signals.push('quantitative/algorithmic rigor');
  }
  if (DEBUGGING_VERIFICATION_RE.test(trimmed)) {
    depthPoints += 6;
    signals.push('debugging & verification');
  }
  if (STUDY_SYNTHESIS_RE.test(trimmed)) {
    depthPoints += 5;
    signals.push('structured study synthesis');
  }
  rawScope += Math.min(26, depthPoints);

  // 3. Multi-step deliverable verbs & clause breadth (up to 18 pts)
  const verbMatches = new Set(
    (trimmed.match(DELIVERABLE_VERBS_RE) ?? []).map((v) => v.toLowerCase())
  );
  if (verbMatches.size >= 3) {
    rawScope += 12;
    signals.push('multi-stage deliverables');
  } else if (verbMatches.size === 2) {
    rawScope += 8;
    signals.push('paired deliverables');
  } else if (verbMatches.size === 1) {
    rawScope += 4;
  }

  const stepSeparators = (
    trimmed.match(/(\band\b|\bthen\b|\bplus\b|,|;|\n|->|\b1\.|\b2\.|\b-\s)/gi) ?? []
  ).length;
  if (stepSeparators >= 2) {
    rawScope += 6;
    if (!signals.includes('multi-stage deliverables')) {
      signals.push('multi-step sequence');
    }
  } else if (stepSeparators === 1) {
    rawScope += 3;
  }

  // 4. Concrete output / measurable acceptance signals (up to 8 pts)
  const hasNumbers = /\b\d+\b/.test(trimmed);
  const hasConcreteArtifact = CONCRETE_OUTPUT_RE.test(trimmed);
  if (hasNumbers && hasConcreteArtifact) {
    rawScope += 8;
    signals.push('quantified output targets');
  } else if (hasNumbers || hasConcreteArtifact) {
    rawScope += 4;
    signals.push('concrete output artifact');
  }

  // 5. Text specificity
  const isLowSpecificity = words.length < 4 || trimmed.length < 18;
  if (!isLowSpecificity) {
    if (words.length >= 22) rawScope += 11;
    else if (words.length >= 10) rawScope += 7;
    else rawScope += 4;
  }

  const scopeScore = Math.max(8, Math.min(82, rawScope));
  const hasClearDeliverables =
    !isLowSpecificity && (verbMatches.size >= 1 || hasConcreteArtifact || stepSeparators >= 1);

  const expectedMinutesForScope = Math.max(
    15,
    Math.round(baseTopicMinutes * (0.85 + scopeScore / 220))
  );

  return {
    scopeScore,
    expectedMinutesForScope,
    signals,
    hasClearDeliverables,
    isLowSpecificity,
  };
}

export interface DynamicDifficultyResult {
  difficulty: DifficultyTier;
  evaluatedHardnessScore: number;
  scopeScore: number;
  timePressureDelta: number;
  expectedMinutesForScope: number;
  topicWeight: number;
  intensityScore: number;
  eloReward: number;
  eloPenalty: number;
  checkpointBonusElo: number;
  hardnessExplanation: string;
  rationale: string;
  isLowSpecificity: boolean;
  hasClearDeliverables: boolean;
}

export interface CalculateDifficultyOptions {
  taskDescription?: string;
  baselineSeconds?: number;
}

export function calculateDifficultyAndElo(
  category: string,
  durationMinutes?: number,
  options?: CalculateDifficultyOptions
): DynamicDifficultyResult {
  const normalizedCat = category.trim().toUpperCase() || 'DEEP WORK';
  const topicWeight = resolveTopicWeight(normalizedCat);
  const fallbackMins = Math.round(
    (options?.baselineSeconds ?? getCommonTopicBaselineSeconds(normalizedCat)) / 60
  );
  const mins = Math.max(5, Math.min(360, Math.round(durationMinutes ?? fallbackMins)));

  const scope = evaluateTaskDescriptionScope(
    options?.taskDescription ?? '',
    normalizedCat,
    options?.baselineSeconds
  );

  // Increasing allowed time on a fixed task reduces time-pressure difficulty;
  // tightening the window below expected scope duration raises difficulty.
  const paceRatio = mins / Math.max(10, scope.expectedMinutesForScope);
  const timePressureDelta =
    paceRatio < 1
      ? Math.min(28, Math.round((1 - paceRatio) * 42))
      : -Math.min(26, Math.round((paceRatio - 1) * 24));

  const evaluatedHardnessScore = Math.max(
    8,
    Math.min(100, Math.round(scope.scopeScore + timePressureDelta))
  );

  let difficulty: DifficultyTier = 'Standard';
  if (evaluatedHardnessScore >= 78) {
    difficulty = 'Mythic';
  } else if (evaluatedHardnessScore >= 58) {
    difficulty = 'Extreme';
  } else if (evaluatedHardnessScore >= 36) {
    difficulty = 'Hard';
  }

  const eloReward = Math.max(12, Math.round(10 + evaluatedHardnessScore * 0.34));
  const eloPenalty = Math.max(8, Math.round(6 + evaluatedHardnessScore * 0.22));
  const checkpointBonusElo =
    difficulty === 'Mythic' ? 8 : difficulty === 'Extreme' ? 6 : difficulty === 'Hard' ? 5 : 4;

  const signalSummary =
    scope.signals.length > 0
      ? scope.signals.slice(0, 3).join(', ')
      : scope.isLowSpecificity
        ? 'brief description — add concrete deliverables to sharpen scope'
        : `${normalizedCat.toLowerCase()} baseline scope`;

  const pressureSummary =
    timePressureDelta >= 5
      ? `tight ${mins}m window vs ~${scope.expectedMinutesForScope}m expected (+${timePressureDelta} pressure)`
      : timePressureDelta <= -5
        ? `${mins}m buffer eases pacing (${timePressureDelta} time pressure)`
        : `balanced ${mins}m pacing near ~${scope.expectedMinutesForScope}m scope`;

  const hardnessExplanation = `${signalSummary}; ${pressureSummary}.`;
  const rationale = `Hardness ${evaluatedHardnessScore}/100 (${difficulty}) • ${hardnessExplanation} (+${eloReward} / -${eloPenalty} ELO)`;

  return {
    difficulty,
    evaluatedHardnessScore,
    scopeScore: scope.scopeScore,
    timePressureDelta,
    expectedMinutesForScope: scope.expectedMinutesForScope,
    topicWeight,
    intensityScore: evaluatedHardnessScore,
    eloReward,
    eloPenalty,
    checkpointBonusElo,
    hardnessExplanation,
    rationale,
    isLowSpecificity: scope.isLowSpecificity,
    hasClearDeliverables: scope.hasClearDeliverables,
  };
}

export function formatDurationShort(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function classifyVerificationTrack(category: string): VerificationTrack {
  const c = category.trim().toUpperCase();
  if (
    c.includes('TECH') ||
    c.includes('SYSTEM') ||
    c.includes('LATENCY') ||
    c.includes('FINTECH') ||
    c.includes('SOFTWARE') ||
    c.includes('CODE') ||
    c.includes('CODING') ||
    c.includes('DEV') ||
    c.includes('API') ||
    c.includes('WEB') ||
    c.includes('BACKEND') ||
    c.includes('FRONTEND') ||
    c.includes('ENGINEERING') ||
    c.includes('KERNEL') ||
    c.includes('ALGO')
  ) {
    return 'software';
  }
  if (
    c.includes('STUDY') ||
    c.includes('EXAM') ||
    c.includes('RESEARCH') ||
    c.includes('WRITING') ||
    c.includes('MATH') ||
    c.includes('SCIENCE') ||
    c.includes('COURSE') ||
    c.includes('LECTURE') ||
    c.includes('BOOK') ||
    c.includes('ACADEMIC')
  ) {
    return 'studies';
  }
  return 'general';
}

export function getVerificationMcqsForCategory(category: string): VerificationMcqItem[] {
  const track = classifyVerificationTrack(category);
  const c = category.trim().toUpperCase();

  if (track === 'studies') {
    if (c.includes('MATH') || c.includes('ALGO')) {
      return [
        {
          id: 'stu-math-1',
          prompt: 'Which study validation step confirms you truly mastered a fast problem-solving session?',
          options: [
            'Skimming solved examples without writing steps',
            'Re-deriving key proofs/edge cases from a blank sheet without hints',
            'Copying the final answer key verbatim',
          ],
          correctIndex: 1,
        },
        {
          id: 'stu-math-2',
          prompt: 'When checking a proof or quantitative solution completed early, what is highest signal?',
          options: [
            'Testing boundary inputs and verifying every assumption/constraint holds',
            'Closing the notebook immediately',
            'Skipping units and dimensional sanity checks',
          ],
          correctIndex: 0,
        },
        {
          id: 'stu-math-3',
          prompt: 'Which retention technique turns rapid study into durable recall?',
          options: [
            'Passive highlighting only',
            'Active recall summary in your own words plus one self-test problem',
            'Rereading the same paragraph five times',
          ],
          correctIndex: 1,
        },
      ];
    }

    return [
      {
        id: 'stu-gen-1',
        prompt: 'What demonstrates genuine comprehension after finishing a study sprint ahead of baseline?',
        options: [
          'Summarizing core concepts from memory and identifying one weak spot to revisit',
          'Highlighting every sentence on the page',
          'Leaving all practice prompts unanswered',
        ],
        correctIndex: 0,
      },
      {
        id: 'stu-gen-2',
        prompt: 'Why pair active recall notes with a concrete practice check on fast completions?',
        options: [
          'It adds busywork without checking accuracy',
          'It distinguishes surface familiarity from verifiable mastery',
          'It deletes your prior study progress',
        ],
        correctIndex: 1,
      },
      {
        id: 'stu-gen-3',
        prompt: 'Which artifact makes a peer/self study audit immediately verifiable?',
        options: [
          'Key takeaways, worked examples/citations, and any missed questions noted',
          'A blank submission with no summary',
          'Only a generic title without notes',
        ],
        correctIndex: 0,
      },
    ];
  }

  if (track === 'software') {
    return [
      {
        id: 'sw-1',
        prompt: 'Which signal best validates a software milestone completed significantly ahead of baseline?',
        options: [
          'A clean build/test pass alongside concrete commit/PR or repo artifact proof',
          'Writing "done" without running typechecks or verifying behavior',
          'Disabling compiler and lint checks',
        ],
        correctIndex: 0,
      },
      {
        id: 'sw-2',
        prompt: 'Before marking an engineering sprint finished early, what should your verification check cover?',
        options: [
          'Happy-path UI only while ignoring error states',
          'Edge cases, persistence/state wiring, and clean compilation',
          'Deleting existing tests to save time',
        ],
        correctIndex: 1,
      },
    ];
  }

  return [
    {
      id: 'gen-1',
      prompt: 'What turns an unusually fast sprint completion into a high-confidence verified win?',
      options: [
        'Concrete milestone notes plus measurable deliverable evidence',
        'Ending the timer without checking output quality',
        'Skipping all review criteria',
      ],
      correctIndex: 0,
    },
    {
      id: 'gen-2',
      prompt: 'When evaluating speed vs. baseline, what protects output quality?',
      options: [
        'Confirming all planned deliverables meet your standard before claiming completion',
        'Leaving the hardest section unfinished',
        'Ignoring errors or missing artifacts',
      ],
      correctIndex: 0,
    },
  ];
}

export function isFastCompletion(params: {
  actualSeconds: number;
  targetSeconds: number;
  baselineSeconds: number;
}): boolean {
  const actual = Math.max(1, Math.round(params.actualSeconds));
  const baseline = Math.max(300, Math.round(params.baselineSeconds));
  const target = Math.max(300, Math.round(params.targetSeconds));
  return actual < Math.round(baseline * 0.72) || actual < Math.round(target * 0.65);
}

export interface VerdictEvaluation {
  verdict: ChessVerdict;
  breakdown: string;
  score: number;
  eloMultiplier: number;
  historicalCount: number;
  historicalAvgSeconds: number | null;
  baselineSeconds: number;
  wasFastCompletion: boolean;
}

export function evaluateCompletionVerdict(params: {
  actualSeconds: number;
  targetSeconds: number;
  baselineSeconds: number;
  extendedSeconds?: number;
  difficulty: string;
  evaluatedHardnessScore?: number;
  taskDescription?: string;
  category: string;
  checkpointsCount: number;
  historicalRuns: RunRecord[];
  communityCount?: number;
  communityAvgSeconds?: number | null;
  verificationPassed?: boolean;
  verificationProvided?: boolean;
  quizScorePercent?: number;
  hasProofAttachment?: boolean;
}): VerdictEvaluation {
  const actual = Math.max(1, Math.round(params.actualSeconds));
  const target = Math.max(60, Math.round(params.targetSeconds));
  const baseline = Math.max(300, Math.round(params.baselineSeconds));
  const extended = Math.max(0, Math.round(params.extendedSeconds ?? 0));
  const normalizedCat = params.category.trim().toUpperCase() || 'DEEP WORK';

  const baselineRatio = actual / baseline;
  const targetRatio = actual / target;
  const fastRun = isFastCompletion({
    actualSeconds: actual,
    targetSeconds: target,
    baselineSeconds: baseline,
  });

  const similarCompleted = params.historicalRuns.filter(
    (r) => r.status === 'completed' && r.category.trim().toUpperCase() === normalizedCat
  );
  const historicalAvgSeconds =
    params.communityAvgSeconds && (params.communityCount ?? 0) > 0
      ? Math.round(params.communityAvgSeconds)
      : similarCompleted.length > 0
        ? Math.round(
            similarCompleted.reduce((sum, r) => sum + r.elapsedSeconds, 0) /
              similarCompleted.length
          )
        : null;
  const historicalCount = Math.max(params.communityCount ?? 0, similarCompleted.length);

  const hasValidProof = Boolean(
    params.verificationPassed || params.checkpointsCount > 0 || params.hasProofAttachment
  );

  let score = 52;
  let speedSummary = '';

  if (fastRun) {
    if (params.verificationPassed) {
      // Verified speedrun faster than baseline/target boosts rating strongly
      const speedAdvantage = Math.max(0, 1 - Math.min(baselineRatio, targetRatio));
      score = 78 + Math.min(18, Math.round(speedAdvantage * 32));
      speedSummary = `Verified speedrun (${formatDurationShort(
        actual
      )} vs ${formatDurationShort(baseline)} baseline).`;
    } else if (params.verificationProvided) {
      score = 46;
      speedSummary = `Fast finish (${formatDurationShort(
        actual
      )} vs ${formatDurationShort(baseline)} baseline) with partial verification.`;
    } else {
      score = baselineRatio < 0.35 ? 16 : 30;
      speedSummary = `Ended early (${formatDurationShort(
        actual
      )} vs ${formatDurationShort(baseline)} baseline) without passing speedrun verification.`;
    }
  } else if (actual <= baseline * 0.9 && actual <= target * 0.95) {
    // Beat both baseline & target cleanly without triggering fast-finish modal
    if (hasValidProof) {
      score = actual <= baseline * 0.8 ? 80 : 75;
      speedSummary = `Ahead of baseline & target (${formatDurationShort(
        actual
      )} vs ${formatDurationShort(baseline)} baseline) with proof.`;
    } else {
      score = 56;
      speedSummary = `Finished under baseline (${formatDurationShort(
        actual
      )} vs ${formatDurationShort(baseline)}) without proof checkpoints.`;
    }
  } else if (actual <= baseline * 1.05 && actual <= target) {
    score = hasValidProof ? 68 : 58;
    speedSummary = `On-pace finish at ${formatDurationShort(actual)} (${Math.round(
      targetRatio * 100
    )}% of target, baseline ${formatDurationShort(baseline)}).`;
  } else if (actual <= baseline * 1.2) {
    score = 55;
    speedSummary = `Slightly slower than baseline (${formatDurationShort(
      actual
    )} vs ${formatDurationShort(baseline)} baseline).`;
  } else if (actual <= baseline * 1.45) {
    score = 43;
    speedSummary = `Ran over baseline (${formatDurationShort(
      actual
    )} vs ${formatDurationShort(baseline)} baseline), lowering time efficiency.`;
  } else {
    score = 32;
    speedSummary = `Took much longer than expected (${formatDurationShort(
      actual
    )} vs ${formatDurationShort(baseline)} baseline), lowering time efficiency.`;
  }

  // Penalize needing extra timer extensions
  let extensionClause = '';
  if (extended > 0) {
    const extMins = Math.max(1, Math.round(extended / 60));
    const extPenalty = Math.min(18, 4 + Math.round(extMins * 0.6));
    score -= extPenalty;
    extensionClause = `Extended timer by +${extMins}m (-${extPenalty} efficiency).`;
  }

  // Checkpoints & proof attachment quality
  if (params.checkpointsCount >= 2) {
    score += 10;
  } else if (params.checkpointsCount === 1) {
    score += 5;
  } else if (!fastRun) {
    score -= 6;
  }

  if (params.hasProofAttachment) {
    score += 6;
  }

  // Factor dynamic task description hardness into the verdict
  const fallbackHardness =
    params.difficulty === 'Mythic'
      ? 84
      : params.difficulty === 'Extreme'
        ? 66
        : params.difficulty === 'Hard'
          ? 46
          : 24;
  const effectiveHardness =
    typeof params.evaluatedHardnessScore === 'number' && params.evaluatedHardnessScore > 0
      ? params.evaluatedHardnessScore
      : params.taskDescription
        ? calculateDifficultyAndElo(normalizedCat, Math.round(target / 60), {
            taskDescription: params.taskDescription,
            baselineSeconds: baseline,
          }).evaluatedHardnessScore
        : fallbackHardness;

  const rawHardnessBonus =
    effectiveHardness >= 78
      ? 10
      : effectiveHardness >= 58
        ? 7
        : effectiveHardness >= 36
          ? 4
          : 2;

  if (!fastRun || params.verificationPassed) {
    const scaledBonus =
      baselineRatio > 1.25 ? Math.floor(rawHardnessBonus / 2) : rawHardnessBonus;
    score += scaledBonus;
  }

  if (typeof params.quizScorePercent === 'number') {
    if (params.quizScorePercent === 100) score += 6;
    else if (params.quizScorePercent < 60 && fastRun) score -= 14;
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));

  let verdict: ChessVerdict = 'Good';
  if (clampedScore >= 94 && (!fastRun || params.verificationPassed)) {
    verdict = 'Mythical';
  } else if (clampedScore >= 84 && (!fastRun || params.verificationPassed)) {
    verdict = 'Brilliant';
  } else if (clampedScore >= 72) {
    verdict = 'Great';
  } else if (clampedScore >= 58) {
    verdict = 'Good';
  } else if (clampedScore >= 42) {
    verdict = 'Nice';
  } else if (clampedScore >= 25) {
    verdict = 'Inaccurate';
  } else {
    verdict = 'Blunder';
  }

  const eloMultiplier =
    verdict === 'Mythical'
      ? 1.4
      : verdict === 'Brilliant'
        ? 1.25
        : verdict === 'Great'
          ? 1.1
          : verdict === 'Good'
            ? 1.0
            : verdict === 'Nice'
              ? 0.8
              : verdict === 'Inaccurate'
                ? 0.4
                : 0.1;

  const verificationClause = fastRun
    ? params.verificationPassed
      ? 'Category proof verification passed.'
      : params.verificationProvided
        ? 'Verification submitted with partial validation.'
        : 'Skipped proof verification — verdict capped.'
    : `${params.checkpointsCount} checkpoint${params.checkpointsCount === 1 ? '' : 's'} logged.`;

  const hardnessClause = `Task hardness: ${effectiveHardness}/100 (${params.difficulty}).`;

  const historyClause =
    historicalAvgSeconds !== null
      ? `Topic avg: ${formatDurationShort(historicalAvgSeconds)} across ${historicalCount} run${
          historicalCount === 1 ? '' : 's'
        }.`
      : `Establishing baseline for ${normalizedCat}.`;

  const breakdown = [
    `${verdict} (${clampedScore}/100): ${speedSummary}`,
    extensionClause,
    verificationClause,
    hardnessClause,
    historyClause,
  ]
    .filter(Boolean)
    .join(' ');

  return {
    verdict,
    breakdown,
    score: clampedScore,
    eloMultiplier,
    historicalCount,
    historicalAvgSeconds,
    baselineSeconds: baseline,
    wasFastCompletion: fastRun,
  };
}

export interface ForfeitGuidance {
  advice: string;
  encouragement: string;
}

export function generateForfeitGuidance(params: {
  actualSeconds: number;
  targetSeconds: number;
  difficulty: string;
  category: string;
  checkpointsCount: number;
  taskDescription?: string;
  evaluatedHardnessScore?: number;
  baselineSeconds?: number;
}): ForfeitGuidance {
  const actual = Math.max(0, Math.round(params.actualSeconds));
  const target = Math.max(60, Math.round(params.targetSeconds));
  const ratio = actual / target;
  const minsDone = Math.round(actual / 60);
  const minsTarget = Math.round(target / 60);

  const scope = evaluateTaskDescriptionScope(
    params.taskDescription ?? '',
    params.category,
    params.baselineSeconds
  );
  const hardness =
    typeof params.evaluatedHardnessScore === 'number' && params.evaluatedHardnessScore > 0
      ? params.evaluatedHardnessScore
      : params.difficulty === 'Mythic'
        ? 84
        : params.difficulty === 'Extreme'
          ? 66
          : params.difficulty === 'Hard'
            ? 46
            : 24;
  const baselineMins = Math.round(
    (params.baselineSeconds ?? getCommonTopicBaselineSeconds(params.category)) / 60
  );

  const highScopeShortWindow =
    (hardness >= 58 && minsTarget < scope.expectedMinutesForScope * 0.9) ||
    (scope.scopeScore >= 46 && minsTarget <= 35);

  let advice = '';
  if (highScopeShortWindow) {
    advice = `Your task description rated ${hardness}/100 hardness (~${scope.expectedMinutesForScope}m expected scope) inside a tight ${minsTarget}m window, and the run stopped at ${formatDurationShort(
      actual
    )}. Next attempt, split the deliverables in half or widen the timer toward ${Math.max(
      minsTarget + 15,
      baselineMins
    )}m with a mid-run checkpoint.`;
  } else if (scope.isLowSpecificity || !scope.hasClearDeliverables) {
    advice = `The run stopped at ${formatDurationShort(
      actual
    )} / ${minsTarget}m with a brief or open-ended task description${
      params.checkpointsCount === 0 ? ' and 0 checkpoint proofs' : ''
    }. Next time, write 2–3 concrete deliverables in the description so progress stays measurable, and lock a Checkpoint & Sling Proof early.`;
  } else if (ratio < 0.25) {
    advice = `Opening friction caught you early (${formatDurationShort(
      actual
    )} / ${minsTarget}m) on a ${hardness}/100 hardness task. Break ${params.category} into a smaller ${Math.max(
      15,
      Math.min(25, Math.round(minsTarget * 0.5))
    )}m starter milestone and capture a setup proof in the first 5 minutes.`;
  } else if (ratio < 0.65) {
    advice =
      params.checkpointsCount === 0
        ? `Momentum dropped mid-sprint around ${minsDone}m (${hardness}/100 hardness) with 0 checkpoint proofs anchoring the session. Schedule one Checkpoint & Sling Proof halfway through your next run.`
        : `Mid-run fatigue hit at ${minsDone}m of ${minsTarget}m under ${params.difficulty} (${hardness}/100) load. Trim one deliverable from the task description or split the remaining steps into a second block.`;
  } else {
    advice = `You pushed ${Math.round(
      ratio * 100
    )}% of the way (${formatDurationShort(
      actual
    )}) on a ${hardness}/100 hardness sprint, right near the finish line. Next retry, trim one edge deliverable or give yourself a +${Math.max(
      10,
      Math.round(minsTarget * 0.2)
    )}m pacing buffer from the start.`;
  }

  const encouragement =
    minsDone >= 10
      ? `You still put ${minsDone} real minutes on the clock — reset, refine the task scope, and come back sharper.`
      : 'Every clean restart beats forcing a broken session. Take a breath, tighten the task description, and retry when ready.';

  return { advice, encouragement };
}
