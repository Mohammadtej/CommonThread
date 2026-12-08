import type { UserStatsRecord } from '../types/api';

export interface RankedClusterInput {
  clusterId: string;
  votes: number;
  createdAt: number;
}

export interface ScoreBreakdown {
  basePoints: number;
  bonusPoints: number;
  totalPoints: number;
}

/**
 * Computes percentage rounded to 1 decimal place (0-100).
 */
export function computeMatchPercent(votes: number, totalPlayers: number): number {
  if (totalPlayers <= 0 || votes <= 0) return 0;
  return Math.round((votes / totalPlayers) * 1000) / 10;
}

/**
 * Deterministic rank tie-breaking:
 * 1. Highest votes first
 * 2. Earliest cluster creation timestamp
 * 3. Alphabetical by clusterId
 */
export function sortClustersForRanking<T extends RankedClusterInput>(clusters: T[]): T[] {
  return [...clusters].sort((a, b) => {
    if (b.votes !== a.votes) return b.votes - a.votes;
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    return a.clusterId.localeCompare(b.clusterId);
  });
}

/**
 * Top-5 bonus points:
 * #1 -> +150 pts
 * #2 or #3 -> +75 pts
 * #4 or #5 -> +40 pts
 * > 5 or unranked -> +0 pts
 */
export function getTop5Bonus(rank: number): number {
  if (rank === 1) return 150;
  if (rank === 2 || rank === 3) return 75;
  if (rank === 4 || rank === 5) return 40;
  return 0;
}

/**
 * Calculates score for live players vs stale-post late entrants.
 */
export function calculateScore(
  matchPercent: number,
  rank: number,
  isLateEntry: boolean
): ScoreBreakdown {
  const basePoints = isLateEntry ? 0 : Math.round(matchPercent * 10);
  const bonusPoints = getTop5Bonus(rank);
  return {
    basePoints,
    bonusPoints,
    totalPoints: basePoints + bonusPoints,
  };
}

/**
 * Returns the UTC YYYY-MM-DD string for the day immediately before `dayId`.
 */
export function getPreviousDayId(dayId: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayId);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month, day));
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/**
 * Updates user streak and aggregate stats after a guess is locked in.
 * Consecutive-day streaks advance only on Live plays.
 */
export function updateUserStats(
  existing: UserStatsRecord | null,
  params: {
    dayId: string;
    rank: number;
    totalPoints: number;
    isLateEntry: boolean;
  }
): UserStatsRecord {
  const prev: UserStatsRecord = existing ?? {
    currentStreak: 0,
    maxStreak: 0,
    totalPlayed: 0,
    top5Finishes: 0,
    totalPoints: 0,
    lastPlayedDay: '',
  };

  let currentStreak = prev.currentStreak;
  let lastPlayedDay = prev.lastPlayedDay;

  if (!params.isLateEntry) {
    const yesterdayId = getPreviousDayId(params.dayId);
    if (prev.lastPlayedDay === params.dayId) {
      currentStreak = Math.max(1, prev.currentStreak);
    } else if (yesterdayId && prev.lastPlayedDay === yesterdayId) {
      currentStreak = prev.currentStreak + 1;
    } else {
      currentStreak = 1;
    }
    lastPlayedDay = params.dayId;
  }

  const maxStreak = Math.max(prev.maxStreak, currentStreak);
  const top5Finishes = prev.top5Finishes + (params.rank >= 1 && params.rank <= 5 ? 1 : 0);

  return {
    currentStreak,
    maxStreak,
    totalPlayed: prev.totalPlayed + 1,
    top5Finishes,
    totalPoints: prev.totalPoints + params.totalPoints,
    lastPlayedDay,
  };
}
