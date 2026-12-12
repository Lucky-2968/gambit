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

export interface DynamicDifficultyResult {
  difficulty: DifficultyTier;
  topicWeight: number;
  intensityScore: number;
  eloReward: number;
  eloPenalty: number;
  checkpointBonusElo: number;
  rationale: string;
}

export function calculateDifficultyAndElo(
  category: string,
  durationMinutes?: number
): DynamicDifficultyResult {
  const normalizedCat = category.trim().toUpperCase() || 'DEEP WORK';
  const topicWeight = resolveTopicWeight(normalizedCat);
  const fallbackMins = Math.round(getCommonTopicBaselineSeconds(normalizedCat) / 60);
  const mins = Math.max(5, Math.min(360, Math.round(durationMinutes ?? fallbackMins)));
  const intensityScore = Math.round(mins * topicWeight);

  let difficulty: DifficultyTier = 'Standard';
  if (intensityScore >= 115 || (topicWeight >= 1.4 && mins >= 60)) {
    difficulty = 'Mythic';
  } else if (intensityScore >= 75 || (topicWeight >= 1.3 && mins >= 50)) {
    difficulty = 'Extreme';
  } else if (intensityScore >= 45 || topicWeight >= 1.2) {
    difficulty = 'Hard';
  }

  const eloReward = Math.max(12, Math.round(10 + intensityScore * 0.25));
  const eloPenalty = Math.max(8, Math.round(6 + intensityScore * 0.16));
  const checkpointBonusElo =
    difficulty === 'Mythic' ? 8 : difficulty === 'Extreme' ? 6 : difficulty === 'Hard' ? 5 : 4;

  const rationale = `${mins}m in ${normalizedCat} (×${topicWeight.toFixed(
    2
  )} topic weight) → ${difficulty} tier (+${eloReward} / -${eloPenalty} ELO)`;

  return {
    difficulty,
    topicWeight,
    intensityScore,
    eloReward,
    eloPenalty,
    checkpointBonusElo,
    rationale,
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
  difficulty: string;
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

  let score = 50;
  let speedSummary = '';

  if (fastRun) {
    if (params.verificationPassed) {
      // Genuine verified speedrun faster than baseline!
      const speedAdvantage = Math.max(0, 1 - baselineRatio);
      score = 78 + Math.min(18, Math.round(speedAdvantage * 32));
      speedSummary = `Verified speedrun (${formatDurationShort(
        actual
      )} vs ${formatDurationShort(baseline)} baseline).`;
    } else if (params.verificationProvided) {
      // Submitted verification, but partial score / lower confidence
      score = 44;
      speedSummary = `Fast finish (${formatDurationShort(
        actual
      )} vs ${formatDurationShort(baseline)} baseline) with partial verification.`;
    } else {
      // Unverified fast completion — strictly penalized
      score = baselineRatio < 0.35 ? 16 : 30;
      speedSummary = `Ended very early (${formatDurationShort(
        actual
      )} vs ${formatDurationShort(baseline)} baseline) without passing speedrun verification.`;
    }
  } else {
    // Normal / sustained pace relative to baseline & target
    if (targetRatio >= 0.92 && baselineRatio >= 0.85) {
      score = 72;
    } else if (targetRatio >= 0.78 || baselineRatio >= 0.75) {
      score = 64;
    } else {
      score = 52;
    }
    speedSummary = `Completed at ${formatDurationShort(actual)} (${Math.round(
      targetRatio * 100
    )}% of ${formatDurationShort(target)} target, baseline ${formatDurationShort(baseline)}).`;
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

  // Difficulty weight bonus (earned when completed meaningfully or verified)
  const diffBonus =
    params.difficulty === 'Mythic'
      ? 10
      : params.difficulty === 'Extreme'
        ? 7
        : params.difficulty === 'Hard'
          ? 4
          : 2;

  if (!fastRun || params.verificationPassed) {
    score += diffBonus;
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

  const historyClause =
    historicalAvgSeconds !== null
      ? `Topic avg: ${formatDurationShort(historicalAvgSeconds)} across ${historicalCount} run${
          historicalCount === 1 ? '' : 's'
        }.`
      : `Establishing baseline for ${normalizedCat}.`;

  const breakdown = `${verdict} (${clampedScore}/100): ${speedSummary} ${verificationClause} ${historyClause}`;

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
}): ForfeitGuidance {
  const actual = Math.max(0, Math.round(params.actualSeconds));
  const target = Math.max(60, Math.round(params.targetSeconds));
  const ratio = actual / target;
  const minsDone = Math.round(actual / 60);
  const minsTarget = Math.round(target / 60);

  let advice = '';
  if (ratio < 0.25) {
    advice = `Opening friction caught you early (${formatDurationShort(
      actual
    )} / ${minsTarget}m). Break ${params.category} into a smaller ${Math.max(
      15,
      Math.min(25, Math.round(minsTarget * 0.5))
    )}m starter block and capture a quick setup proof in the first 5 minutes.`;
  } else if (ratio < 0.65) {
    advice =
      params.checkpointsCount === 0
        ? `Momentum dropped mid-sprint around ${minsDone}m with 0 checkpoint proofs anchoring the session. Schedule one Checkpoint & Sling Proof halfway through your next run.`
        : `Mid-run fatigue hit at ${minsDone}m of ${minsTarget}m under ${params.difficulty} load. Consider trimming scope by 10–15m or locking a mid-block milestone first.`;
  } else {
    advice = `You pushed ${Math.round(
      ratio * 100
    )}% of the way (${formatDurationShort(
      actual
    )}), right near the finish line. Next retry, use Extend Time selectively or lower the target by 5–10m so the closing stretch stays sustainable.`;
  }

  const encouragement =
    minsDone >= 10
      ? `You still put ${minsDone} real minutes on the clock — reset, adjust the target, and come back sharper.`
      : 'Every clean restart beats forcing a broken session. Take a breath, log what got in the way, and retry when ready.';

  return { advice, encouragement };
}
