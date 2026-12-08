import { ChessVerdict, DifficultyTier, RunRecord } from '../types';

export interface TopicWeightInfo {
  label: string;
  weight: number;
}

export const TOPIC_CATEGORIES: TopicWeightInfo[] = [
  { label: 'DEEP WORK', weight: 1.0 },
  { label: 'STUDY & EXAM PREP', weight: 1.05 },
  { label: 'CREATIVE BUILD', weight: 1.05 },
  { label: 'RESEARCH & WRITING', weight: 1.1 },
  { label: 'FITNESS & DISCIPLINE', weight: 1.15 },
  { label: 'TECH & ENGINEERING', weight: 1.2 },
  { label: 'ALGORITHMS & MATH', weight: 1.25 },
  { label: 'FINTECH SYSTEMS', weight: 1.3 },
  { label: 'SYSTEMS ARCHITECTURE', weight: 1.35 },
  { label: 'LOW-LATENCY CORE', weight: 1.4 },
];

export function resolveTopicWeight(category: string): number {
  const normalized = category.trim().toUpperCase();
  const exact = TOPIC_CATEGORIES.find((t) => t.label === normalized);
  if (exact) return exact.weight;

  if (
    normalized.includes('SYSTEM') ||
    normalized.includes('LATENCY') ||
    normalized.includes('KERNEL') ||
    normalized.includes('CRYPTO') ||
    normalized.includes('DISTRIBUTED')
  ) {
    return 1.35;
  }
  if (
    normalized.includes('ALGO') ||
    normalized.includes('MATH') ||
    normalized.includes('ENGINEERING') ||
    normalized.includes('TECH') ||
    normalized.includes('FINTECH')
  ) {
    return 1.22;
  }
  if (normalized.includes('RESEARCH') || normalized.includes('WRITING')) {
    return 1.1;
  }
  return 1.05;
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
  durationMinutes: number
): DynamicDifficultyResult {
  const mins = Math.max(5, Math.min(360, Math.round(durationMinutes)));
  const topicWeight = resolveTopicWeight(category);
  const intensityScore = Math.round(mins * topicWeight);

  let difficulty: DifficultyTier = 'Standard';
  if (intensityScore >= 115) {
    difficulty = 'Mythic';
  } else if (intensityScore >= 75) {
    difficulty = 'Extreme';
  } else if (intensityScore >= 45) {
    difficulty = 'Hard';
  }

  const eloReward = Math.max(10, Math.round(8 + intensityScore * 0.24));
  const eloPenalty = Math.max(8, Math.round(6 + intensityScore * 0.16));
  const checkpointBonusElo =
    difficulty === 'Mythic' ? 8 : difficulty === 'Extreme' ? 6 : difficulty === 'Hard' ? 5 : 4;

  const rationale = `${mins}m in ${category.trim().toUpperCase() || 'DEEP WORK'} (×${topicWeight.toFixed(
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

export interface VerdictEvaluation {
  verdict: ChessVerdict;
  breakdown: string;
  score: number;
  historicalCount: number;
  historicalAvgSeconds: number | null;
}

export function evaluateCompletionVerdict(params: {
  actualSeconds: number;
  targetSeconds: number;
  difficulty: string;
  category: string;
  checkpointsCount: number;
  historicalRuns: RunRecord[];
}): VerdictEvaluation {
  const actual = Math.max(1, Math.round(params.actualSeconds));
  const target = Math.max(60, Math.round(params.targetSeconds));
  const ratio = actual / target;
  const normalizedCat = params.category.trim().toUpperCase();

  // Filter similar runs: same category OR similar target duration tier (±35%)
  const similarRuns = params.historicalRuns.filter((r) => {
    if (r.status !== 'completed' && r.status !== 'forfeited') return false;
    const sameCat = r.category.trim().toUpperCase() === normalizedCat;
    const durationDiff = Math.abs(r.targetSeconds - target) / target;
    const sameDurationTier = durationDiff <= 0.35;
    return sameCat || sameDurationTier;
  });

  const completedSimilar = similarRuns.filter((r) => r.status === 'completed');
  const historicalAvgSeconds =
    completedSimilar.length > 0
      ? Math.round(
          completedSimilar.reduce((sum, r) => sum + r.elapsedSeconds, 0) /
            completedSimilar.length
        )
      : null;

  const historicalAvgRatio =
    completedSimilar.length > 0
      ? completedSimilar.reduce(
          (sum, r) => sum + r.elapsedSeconds / Math.max(1, r.targetSeconds),
          0
        ) / completedSimilar.length
      : null;

  // Base pacing score from actual / target time
  let score = 0;
  if (ratio >= 0.95) {
    score = 62;
  } else if (ratio >= 0.8) {
    score = 54;
  } else if (ratio >= 0.65) {
    score = 44;
  } else if (ratio >= 0.45) {
    score = 32;
  } else if (ratio >= 0.25) {
    score = 20;
  } else {
    score = 10;
  }

  // Checkpoint discipline
  if (params.checkpointsCount >= 2) {
    score += 18;
  } else if (params.checkpointsCount === 1) {
    score += 11;
  } else {
    score -= 8;
  }

  // Difficulty weight bonus (only meaningful when user completed a substantial portion)
  const diffMultiplier =
    params.difficulty === 'Mythic'
      ? 16
      : params.difficulty === 'Extreme'
        ? 12
        : params.difficulty === 'Hard'
          ? 8
          : 4;
  score += Math.round(diffMultiplier * Math.min(1, ratio));

  // Historical benchmark delta
  let historySummary = `No prior runs in ${normalizedCat} yet — establishing your baseline.`;
  if (historicalAvgSeconds !== null && historicalAvgRatio !== null) {
    const deltaPct = Math.round((ratio - historicalAvgRatio) * 100);
    if (ratio >= historicalAvgRatio && ratio >= 0.75) {
      score += 10;
    } else if (ratio < historicalAvgRatio - 0.2) {
      score -= 8;
    }
    historySummary = `Compared against ${completedSimilar.length} similar run${
      completedSimilar.length > 1 ? 's' : ''
    } (avg ${formatDurationShort(historicalAvgSeconds)}, ${
      deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`
    } vs baseline).`;
  }

  const clampedScore = Math.max(0, Math.min(100, score));

  let verdict: ChessVerdict = 'Solid';
  if (clampedScore >= 90) {
    verdict = 'Brilliant';
  } else if (clampedScore >= 76) {
    verdict = 'Great';
  } else if (clampedScore >= 60) {
    verdict = 'Solid';
  } else if (clampedScore >= 44) {
    verdict = 'Inaccuracy';
  } else if (clampedScore >= 28) {
    verdict = 'Mistake';
  } else {
    verdict = 'Blunder';
  }

  const pct = Math.round(ratio * 100);
  const breakdown = `${verdict} (${clampedScore}/100): Reached ${formatDurationShort(
    actual
  )} of ${formatDurationShort(target)} (${pct}%) at ${params.difficulty} difficulty with ${
    params.checkpointsCount
  } checkpoint${params.checkpointsCount === 1 ? '' : 's'}. ${historySummary}`;

  return {
    verdict,
    breakdown,
    score: clampedScore,
    historicalCount: completedSimilar.length,
    historicalAvgSeconds,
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
