/**
 * HackOps Judging & Normalization Engine
 *
 * Documentation (SEM Decision Support):
 * 1. Raw Weighted Score:
 *    For each criterion i, normalized_i = (score_i / maxScore_i) * 100.
 *    weightedTotal = Σ (normalized_i * (weight_i / 100)).
 *    Persisted on Score.weightedTotal and NEVER overwritten.
 *
 * 2. Cross-Judge Normalization (Z-Score Rescaling):
 *    To reduce harsh-vs-lenient judge bias without modifying raw scores:
 *    - Compute each judge's mean (μ_j) and population std dev (σ_j) across their SUBMITTED evaluations.
 *    - Compute cohort global mean (μ_global) and std dev (σ_global, floored at 10 when n < 2 or σ=0).
 *    - If a judge has ≥ 2 submitted scores and σ_j > 0.001:
 *        z = (raw - μ_j) / σ_j
 *        normalized = clamp(μ_global + z * targetStd, 0, 100)
 *    - Otherwise (single evaluation or identical scores), normalized = raw.
 *
 * 3. Tie Detection:
 *    Teams whose final normalized averages differ by ≤ 0.25 points (after rounding to 2 decimals)
 *    are flagged with `isTied = true` so the organizer can explicitly review and record a tie-break decision.
 */

export interface RubricCriterionInput {
  id: string;
  weight: number;
  maxScore: number;
}

export interface RawScoreRecord {
  id: string;
  judgeId: string;
  judgeName: string;
  teamId: string;
  weightedTotal: number;
  status: string;
  criterionScoresJson: string;
  notes: string | null;
  submittedAt: Date | null;
}

export interface JudgeStats {
  judgeId: string;
  judgeName: string;
  count: number;
  mean: number;
  stdDev: number;
  normalizationApplied: boolean;
}

export interface TeamLeaderboardEntry {
  teamId: string;
  teamName: string;
  trackName: string | null;
  trackColor: string | null;
  tableNumber: string | null;
  hasSubmission: boolean;
  submissionTitle: string | null;
  evaluationCount: number;
  rawAverage: number | null;
  normalizedAverage: number | null;
  rank: number | null;
  isTied: boolean;
  tieReviewed: boolean;
  organizerReviewNote: string | null;
  manualRankOffset: number;
  judgeBreakdowns: Array<{
    judgeId: string;
    judgeName: string;
    rawScore: number;
    normalizedScore: number;
    zScore: number;
    notes: string | null;
  }>;
}

export function calculateWeightedTotal(
  criteria: RubricCriterionInput[],
  scoresMap: Record<string, number>
): number {
  let total = 0;
  for (const c of criteria) {
    const raw = Number(scoresMap[c.id] ?? 0);
    const clamped = Math.max(0, Math.min(c.maxScore, Number.isFinite(raw) ? raw : 0));
    const pct = c.maxScore > 0 ? clamped / c.maxScore : 0;
    total += pct * c.weight;
  }
  return Math.round(total * 100) / 100;
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function populationStdDev(values: number[], avg: number): number {
  if (values.length === 0) return 0;
  const variance = values.reduce((sum, v) => sum + (v - avg) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

export function computeLeaderboard(
  teams: Array<{
    id: string;
    name: string;
    tableNumber: string | null;
    track: { name: string; colorHex: string } | null;
    submission: { title: string } | null;
    tieReviewed: boolean;
    organizerReviewNote: string | null;
    manualRankOffset: number;
  }>,
  scores: RawScoreRecord[],
  tieTolerance = 0.25
): {
  entries: TeamLeaderboardEntry[];
  judgeStats: JudgeStats[];
  cohortMean: number;
  cohortStdDev: number;
  tiedCount: number;
} {
  const submitted = scores.filter((s) => s.status === "SUBMITTED");
  const allRawValues = submitted.map((s) => s.weightedTotal);
  const cohortMean = mean(allRawValues);
  const rawCohortStd = populationStdDev(allRawValues, cohortMean);
  const targetStd = rawCohortStd > 1 ? rawCohortStd : 10;

  // Compute per-judge statistics strictly from submitted evaluations
  const byJudge = new Map<string, { name: string; values: number[] }>();
  for (const s of submitted) {
    const bucket = byJudge.get(s.judgeId) ?? { name: s.judgeName, values: [] };
    bucket.values.push(s.weightedTotal);
    byJudge.set(s.judgeId, bucket);
  }

  const judgeStatsMap = new Map<string, JudgeStats>();
  for (const [judgeId, data] of byJudge.entries()) {
    const avg = mean(data.values);
    const std = populationStdDev(data.values, avg);
    const apply = data.values.length >= 2 && std > 0.001;
    judgeStatsMap.set(judgeId, {
      judgeId,
      judgeName: data.name,
      count: data.values.length,
      mean: round2(avg),
      stdDev: round2(std),
      normalizationApplied: apply,
    });
  }

  const teamScoresMap = new Map<string, TeamLeaderboardEntry["judgeBreakdowns"]>();
  for (const s of submitted) {
    const jStat = judgeStatsMap.get(s.judgeId)!;
    let z = 0;
    let normalized = s.weightedTotal;
    if (jStat.normalizationApplied) {
      z = (s.weightedTotal - jStat.mean) / jStat.stdDev;
      normalized = clamp(cohortMean + z * targetStd, 0, 100);
    }
    const list = teamScoresMap.get(s.teamId) ?? [];
    list.push({
      judgeId: s.judgeId,
      judgeName: s.judgeName,
      rawScore: round2(s.weightedTotal),
      normalizedScore: round2(normalized),
      zScore: round2(z),
      notes: s.notes,
    });
    teamScoresMap.set(s.teamId, list);
  }

  const entries: TeamLeaderboardEntry[] = teams.map((team) => {
    const breakdowns = teamScoresMap.get(team.id) ?? [];
    const hasScores = breakdowns.length > 0;
    return {
      teamId: team.id,
      teamName: team.name,
      trackName: team.track?.name ?? null,
      trackColor: team.track?.colorHex ?? null,
      tableNumber: team.tableNumber,
      hasSubmission: Boolean(team.submission),
      submissionTitle: team.submission?.title ?? null,
      evaluationCount: breakdowns.length,
      rawAverage: hasScores ? round2(mean(breakdowns.map((b) => b.rawScore))) : null,
      normalizedAverage: hasScores ? round2(mean(breakdowns.map((b) => b.normalizedScore))) : null,
      rank: null,
      isTied: false,
      tieReviewed: team.tieReviewed,
      organizerReviewNote: team.organizerReviewNote,
      manualRankOffset: team.manualRankOffset,
      judgeBreakdowns: breakdowns,
    };
  });

  // Sort scored teams by normalizedAverage desc, then manualRankOffset desc, then rawAverage desc
  const scored = entries
    .filter((e) => e.normalizedAverage !== null)
    .sort((a, b) => {
      const diff = (b.normalizedAverage ?? 0) - (a.normalizedAverage ?? 0);
      if (Math.abs(diff) > tieTolerance) return diff;
      if (b.manualRankOffset !== a.manualRankOffset) return b.manualRankOffset - a.manualRankOffset;
      return (b.rawAverage ?? 0) - (a.rawAverage ?? 0);
    });

  // Assign ranks and flag ties within tolerance
  let currentRank = 1;
  for (let i = 0; i < scored.length; i++) {
    const entry = scored[i];
    const prev = i > 0 ? scored[i - 1] : null;
    const next = i < scored.length - 1 ? scored[i + 1] : null;

    const tiedWithPrev =
      prev !== null &&
      Math.abs((prev.normalizedAverage ?? 0) - (entry.normalizedAverage ?? 0)) <= tieTolerance;
    const tiedWithNext =
      next !== null &&
      Math.abs((next.normalizedAverage ?? 0) - (entry.normalizedAverage ?? 0)) <= tieTolerance;

    if (tiedWithPrev && !entry.tieReviewed && !prev.tieReviewed) {
      entry.rank = prev.rank;
    } else if (tiedWithPrev && entry.manualRankOffset === prev.manualRankOffset) {
      entry.rank = prev.rank;
    } else {
      currentRank = i + 1;
      entry.rank = currentRank;
    }

    entry.isTied = Boolean(tiedWithPrev || tiedWithNext);
  }

  const unscored = entries.filter((e) => e.normalizedAverage === null);
  const finalEntries = [...scored, ...unscored];
  const tiedCount = scored.filter((e) => e.isTied).length;

  return {
    entries: finalEntries,
    judgeStats: Array.from(judgeStatsMap.values()).sort((a, b) => a.judgeName.localeCompare(b.judgeName)),
    cohortMean: round2(cohortMean),
    cohortStdDev: round2(rawCohortStd),
    tiedCount,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}
