import type { RedisClient } from '@devvit/web/server';
import type {
  GameStateResponse,
  LeaderboardEntry,
  PromptCategory,
  PromptRecord,
  SettledCluster,
  SettledSnapshot,
  UserGuessRecord,
  UserResult,
  UserStatsRecord,
} from '../types/api';
import {
  formatClusterDisplay,
  GuessValidationError,
  resolveClusterFromCandidates,
  type ExistingClusterCandidate,
} from './clusterEngine';
import {
  calculateScore,
  computeMatchPercent,
  getPreviousDayId,
  sortClustersForRanking,
  updateUserStats,
} from './scoring';
import { getSeedPromptByIndex, type SeedPrompt } from './seedData';

export const TTL_60_DAYS_SEC = 60 * 24 * 60 * 60; // 5,184,000s
export const TTL_30_DAYS_SEC = 30 * 24 * 60 * 60; // 2,592,000s
export const TTL_48_HOURS_SEC = 48 * 60 * 60;      // 172,800s
export const ROUND_DURATION_MS = 24 * 60 * 60 * 1000;

function expiresInSeconds(seconds: number): Date {
  return new Date(Date.now() + seconds * 1000);
}

const keys = {
  postMap: (postId: string) => `post_map:${postId}`,
  prompt: (dayId: string) => `prompt:${dayId}`,
  votes: (dayId: string) => `votes:${dayId}`,
  variants: (dayId: string, clusterId: string) => `variants:${dayId}:${clusterId}`,
  clusterMeta: (dayId: string) => `cluster_meta:${dayId}`,
  userGuess: (dayId: string, userId: string) => `user:${dayId}:${userId}`,
  totalPlayers: (dayId: string) => `total_players:${dayId}`,
  userStats: (userId: string) => `user_stats:${userId}`,
  settled: (dayId: string) => `settled:${dayId}`,
  promptQueue: () => 'prompt_queue',
  postedLock: (dateStr: string) => `posted:${dateStr}`,
  reports: (dayId: string) => `reports:${dayId}`,
  dayCounter: () => 'day_counter',
  commentMap: (commentId: string) => `comment_map:${commentId}`,
  activeDay: () => 'active_day',
};

export interface QueuedPrompt {
  id: string;
  question: string;
  category: PromptCategory;
  queuedAt: number;
}

export class RedisStore {
  constructor(private readonly redis: RedisClient) {}

  async getDayIdForPost(postId: string): Promise<string | undefined> {
    return this.redis.get(keys.postMap(postId));
  }

  async bindPostToDay(postId: string, dayId: string): Promise<void> {
    await this.redis.set(keys.postMap(postId), dayId, {
      expiration: expiresInSeconds(TTL_60_DAYS_SEC),
    });
  }

  async getPrompt(dayId: string): Promise<PromptRecord | null> {
    const raw = await this.redis.hGetAll(keys.prompt(dayId));
    if (!raw || !raw.question) return null;
    return {
      id: raw.id || dayId,
      dayNumber: Number(raw.dayNumber) || 1,
      question: raw.question,
      category: (raw.category as PromptCategory) || 'Everyday Habits',
      stickyCommentId: raw.stickyCommentId || '',
      status: raw.status === 'settled' ? 'settled' : 'active',
      createdAt: Number(raw.createdAt) || Date.now(),
    };
  }

  async setStickyCommentId(dayId: string, stickyCommentId: string): Promise<void> {
    await this.redis.hSet(keys.prompt(dayId), { stickyCommentId });
    await this.redis.expire(keys.prompt(dayId), TTL_60_DAYS_SEC);
  }

  async createSeededRound(params: {
    dayId: string;
    dayNumber: number;
    seed: SeedPrompt;
    stickyCommentId?: string;
    createdAt?: number;
  }): Promise<PromptRecord> {
    const createdAt = params.createdAt ?? Date.now();
    const record: PromptRecord = {
      id: params.seed.id,
      dayNumber: params.dayNumber,
      question: params.seed.question,
      category: params.seed.category,
      stickyCommentId: params.stickyCommentId ?? '',
      status: 'active',
      createdAt,
    };

    await this.redis.hSet(keys.prompt(params.dayId), {
      id: record.id,
      dayNumber: String(record.dayNumber),
      question: record.question,
      category: record.category,
      stickyCommentId: record.stickyCommentId,
      status: record.status,
      createdAt: String(record.createdAt),
    });
    await this.redis.expire(keys.prompt(params.dayId), TTL_60_DAYS_SEC);

    let totalPlayers = 0;
    const metaFields: Record<string, string> = {};
    const zMembers: Array<{ member: string; score: number }> = [];

    for (let idx = 0; idx < params.seed.clusters.length; idx += 1) {
      const cluster = params.seed.clusters[idx];
      let clusterVotes = 0;
      const variantFields: Record<string, string> = {};
      for (const [word, count] of Object.entries(cluster.variants)) {
        variantFields[word] = String(count);
        clusterVotes += count;
      }
      totalPlayers += clusterVotes;
      metaFields[cluster.clusterId] = String(createdAt + idx);
      zMembers.push({ member: cluster.clusterId, score: clusterVotes });

      await this.redis.hSet(keys.variants(params.dayId, cluster.clusterId), variantFields);
      await this.redis.expire(keys.variants(params.dayId, cluster.clusterId), TTL_60_DAYS_SEC);
    }

    if (zMembers.length > 0) {
      await this.redis.zAdd(keys.votes(params.dayId), ...zMembers);
      await this.redis.expire(keys.votes(params.dayId), TTL_60_DAYS_SEC);
    }
    if (Object.keys(metaFields).length > 0) {
      await this.redis.hSet(keys.clusterMeta(params.dayId), metaFields);
      await this.redis.expire(keys.clusterMeta(params.dayId), TTL_60_DAYS_SEC);
    }

    await this.redis.set(keys.totalPlayers(params.dayId), String(totalPlayers), {
      expiration: expiresInSeconds(TTL_60_DAYS_SEC),
    });

    return record;
  }

  async createEmptyRound(params: {
    dayId: string;
    dayNumber: number;
    id: string;
    question: string;
    category: PromptCategory;
    stickyCommentId?: string;
    createdAt?: number;
  }): Promise<PromptRecord> {
    const createdAt = params.createdAt ?? Date.now();
    const record: PromptRecord = {
      id: params.id,
      dayNumber: params.dayNumber,
      question: params.question,
      category: params.category,
      stickyCommentId: params.stickyCommentId ?? '',
      status: 'active',
      createdAt,
    };

    await this.redis.hSet(keys.prompt(params.dayId), {
      id: record.id,
      dayNumber: String(record.dayNumber),
      question: record.question,
      category: record.category,
      stickyCommentId: record.stickyCommentId,
      status: record.status,
      createdAt: String(record.createdAt),
    });
    await this.redis.expire(keys.prompt(params.dayId), TTL_60_DAYS_SEC);

    await this.redis.set(keys.totalPlayers(params.dayId), '0', {
      expiration: expiresInSeconds(TTL_60_DAYS_SEC),
    });

    return record;
  }

  async nextDayNumber(): Promise<number> {
    return this.redis.incrBy(keys.dayCounter(), 1);
  }

  async ensureInitializedForPost(postId: string, nowMs = Date.now()): Promise<string> {
    const existingDayId = await this.getDayIdForPost(postId);
    if (existingDayId) {
      const existingPrompt = await this.getPrompt(existingDayId);
      if (existingPrompt) {
        return existingDayId;
      }
    }

    const dayNumber = await this.nextDayNumber();
    const todayId = new Date(nowMs).toISOString().slice(0, 10);
    const todayPrompt = await this.getPrompt(todayId);
    const cleanPostSuffix = postId.replace(/[^a-z0-9]/gi, '').slice(-8) || String(dayNumber);
    const dayId = todayPrompt ? `${todayId}-${cleanPostSuffix}` : todayId;

    const seed = getSeedPromptByIndex(dayNumber);
    await this.createSeededRound({
      dayId,
      dayNumber,
      seed,
      createdAt: nowMs,
    });
    await this.bindPostToDay(postId, dayId);
    return dayId;
  }

  private async loadLiveClusters(dayId: string): Promise<{
    totalPlayers: number;
    clusters: SettledCluster[];
    variantsByCluster: Record<string, string[]>;
  }> {
    const [zEntries, metaMap, totalStr] = await Promise.all([
      this.redis.zRange(keys.votes(dayId), 0, -1, { by: 'rank', reverse: true }),
      this.redis.hGetAll(keys.clusterMeta(dayId)),
      this.redis.get(keys.totalPlayers(dayId)),
    ]);

    const totalPlayers = Number(totalStr) || 0;
    const variantMaps = await Promise.all(
      zEntries.map((entry) => this.redis.hGetAll(keys.variants(dayId, entry.member)))
    );

    const unsorted = zEntries.map((entry, i) => {
      const variantCounts: Record<string, number> = {};
      for (const [k, v] of Object.entries(variantMaps[i] ?? {})) {
        variantCounts[k] = Number(v) || 0;
      }
      const { label, variants } = formatClusterDisplay(entry.member, variantCounts);
      return {
        clusterId: entry.member,
        label,
        variants,
        allVariantWords: Object.keys(variantCounts),
        votes: entry.score,
        percent: computeMatchPercent(entry.score, totalPlayers),
        createdAt: Number(metaMap[entry.member]) || 0,
      };
    });

    const sorted = sortClustersForRanking(unsorted);
    const variantsByCluster: Record<string, string[]> = {};
    const clusters: SettledCluster[] = sorted.map((c, idx) => {
      variantsByCluster[c.clusterId] = c.allVariantWords;
      return {
        rank: idx + 1,
        clusterId: c.clusterId,
        label: c.label,
        variants: c.variants,
        votes: c.votes,
        percent: c.percent,
        createdAt: c.createdAt,
      };
    });

    return { totalPlayers, clusters, variantsByCluster };
  }

  async getSettledSnapshot(dayId: string): Promise<SettledSnapshot | null> {
    const raw = await this.redis.get(keys.settled(dayId));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as SettledSnapshot;
    } catch {
      return null;
    }
  }

  async settleDay(dayId: string, nowMs = Date.now()): Promise<SettledSnapshot | null> {
    const prompt = await this.getPrompt(dayId);
    if (!prompt) return null;

    const existingSnapshot = await this.getSettledSnapshot(dayId);
    if (prompt.status === 'settled' && existingSnapshot) {
      return existingSnapshot;
    }

    const { totalPlayers, clusters } = await this.loadLiveClusters(dayId);
    const snapshot: SettledSnapshot = {
      dayId,
      dayNumber: prompt.dayNumber,
      settledAt: nowMs,
      totalPlayers,
      clusters,
    };

    await this.redis.set(keys.settled(dayId), JSON.stringify(snapshot), {
      expiration: expiresInSeconds(TTL_60_DAYS_SEC),
    });
    await this.redis.hSet(keys.prompt(dayId), { status: 'settled' });
    await this.redis.expire(keys.prompt(dayId), TTL_60_DAYS_SEC);

    return snapshot;
  }

  async maybeLazySettle(dayId: string, nowMs = Date.now()): Promise<PromptRecord | null> {
    const prompt = await this.getPrompt(dayId);
    if (!prompt) return null;

    const settlesAt = prompt.createdAt + ROUND_DURATION_MS;
    if (prompt.status === 'active' && nowMs >= settlesAt) {
      await this.settleDay(dayId, nowMs);
      return this.getPrompt(dayId);
    }
    return prompt;
  }

  async getUserGuess(dayId: string, userId: string): Promise<UserGuessRecord | null> {
    const raw = await this.redis.hGetAll(keys.userGuess(dayId, userId));
    if (!raw || !raw.rawGuess) return null;
    return {
      rawGuess: raw.rawGuess,
      clusterId: raw.clusterId,
      clusterLabel: raw.clusterLabel || raw.clusterId.toUpperCase(),
      timestamp: Number(raw.timestamp) || 0,
      isLateEntry: raw.isLateEntry === '1',
      sharedComment: raw.sharedComment === '1',
      rank: Number(raw.rank) || 0,
      matchPercent: Number(raw.matchPercent) || 0,
      basePoints: Number(raw.basePoints) || 0,
      bonusPoints: Number(raw.bonusPoints) || 0,
      totalPoints: Number(raw.totalPoints) || 0,
    };
  }

  async getUserStats(userId: string): Promise<UserStatsRecord | null> {
    const raw = await this.redis.hGetAll(keys.userStats(userId));
    if (!raw || Object.keys(raw).length === 0) return null;
    return {
      currentStreak: Number(raw.currentStreak) || 0,
      maxStreak: Number(raw.maxStreak) || 0,
      totalPlayed: Number(raw.totalPlayed) || 0,
      top5Finishes: Number(raw.top5Finishes) || 0,
      totalPoints: Number(raw.totalPoints) || 0,
      lastPlayedDay: raw.lastPlayedDay || '',
    };
  }

  private async saveUserStats(userId: string, stats: UserStatsRecord): Promise<void> {
    await this.redis.hSet(keys.userStats(userId), {
      currentStreak: String(stats.currentStreak),
      maxStreak: String(stats.maxStreak),
      totalPlayed: String(stats.totalPlayed),
      top5Finishes: String(stats.top5Finishes),
      totalPoints: String(stats.totalPoints),
      lastPlayedDay: stats.lastPlayedDay,
    });
    await this.redis.expire(keys.userStats(userId), TTL_30_DAYS_SEC);
  }

  async submitGuess(params: {
    dayId: string;
    userId: string;
    rawGuess: string;
    nowMs?: number;
  }): Promise<GameStateResponse> {
    const nowMs = params.nowMs ?? Date.now();
    const existing = await this.getUserGuess(params.dayId, params.userId);
    if (existing) {
      throw new GuessValidationError('You already locked in your guess for this round.', 409);
    }

    const prompt = await this.maybeLazySettle(params.dayId, nowMs);
    if (!prompt) {
      throw new GuessValidationError('Round not found.', 404);
    }

    const isLateEntry = prompt.status === 'settled';
    let userClusterId = '';
    let userClusterLabel = '';
    let rank = 0;
    let matchPercent = 0;
    let rawDisplay = '';

    if (!isLateEntry) {
      const { clusters, variantsByCluster } = await this.loadLiveClusters(params.dayId);
      const candidates: ExistingClusterCandidate[] = clusters.map((c) => ({
        clusterId: c.clusterId,
        votes: c.votes,
        createdAt: c.createdAt,
        variants: variantsByCluster[c.clusterId],
      }));

      const resolution = resolveClusterFromCandidates(params.rawGuess, candidates);
      rawDisplay = resolution.rawDisplay;
      userClusterId = resolution.clusterId;

      await Promise.all([
        this.redis.zIncrBy(keys.votes(params.dayId), userClusterId, 1),
        this.redis.hIncrBy(keys.variants(params.dayId, userClusterId), rawDisplay, 1),
        this.redis.incrBy(keys.totalPlayers(params.dayId), 1),
        resolution.isNewCluster
          ? this.redis.hSet(keys.clusterMeta(params.dayId), { [userClusterId]: String(nowMs) })
          : Promise.resolve(0),
      ]);

      await Promise.all([
        this.redis.expire(keys.votes(params.dayId), TTL_60_DAYS_SEC),
        this.redis.expire(keys.variants(params.dayId, userClusterId), TTL_60_DAYS_SEC),
        this.redis.expire(keys.totalPlayers(params.dayId), TTL_60_DAYS_SEC),
        this.redis.expire(keys.clusterMeta(params.dayId), TTL_60_DAYS_SEC),
      ]);

      const updated = await this.loadLiveClusters(params.dayId);
      const matched = updated.clusters.find((c) => c.clusterId === userClusterId);
      rank = matched?.rank ?? updated.clusters.length;
      matchPercent = matched?.percent ?? 0;
      userClusterLabel = matched?.label ?? rawDisplay.toUpperCase();
    } else {
      const snapshot =
        (await this.getSettledSnapshot(params.dayId)) ??
        (await this.settleDay(params.dayId, nowMs));

      const frozenClusters = snapshot?.clusters ?? [];
      const candidates: ExistingClusterCandidate[] = frozenClusters.map((c) => ({
        clusterId: c.clusterId,
        votes: c.votes,
        createdAt: c.createdAt,
        variants: [c.label.toLowerCase(), ...c.variants],
      }));

      const resolution = resolveClusterFromCandidates(params.rawGuess, candidates);
      rawDisplay = resolution.rawDisplay;
      userClusterId = resolution.clusterId;

      const matched = !resolution.isNewCluster
        ? frozenClusters.find((c) => c.clusterId === userClusterId)
        : undefined;

      if (matched) {
        rank = matched.rank;
        matchPercent = matched.percent;
        userClusterLabel = matched.label;
      } else {
        rank = frozenClusters.length + 1;
        matchPercent = 0;
        userClusterLabel = rawDisplay.toUpperCase();
      }
    }

    const score = calculateScore(matchPercent, rank, isLateEntry);

    await this.redis.hSet(keys.userGuess(params.dayId, params.userId), {
      rawGuess: rawDisplay,
      clusterId: userClusterId,
      clusterLabel: userClusterLabel,
      timestamp: String(nowMs),
      isLateEntry: isLateEntry ? '1' : '0',
      sharedComment: '0',
      rank: String(rank),
      matchPercent: String(matchPercent),
      basePoints: String(score.basePoints),
      bonusPoints: String(score.bonusPoints),
      totalPoints: String(score.totalPoints),
    });
    await this.redis.expire(keys.userGuess(params.dayId, params.userId), TTL_30_DAYS_SEC);

    const existingStats = await this.getUserStats(params.userId);
    const updatedStats = updateUserStats(existingStats, {
      dayId: params.dayId,
      rank,
      totalPoints: score.totalPoints,
      isLateEntry,
    });
    await this.saveUserStats(params.userId, updatedStats);

    return this.buildGameStateResponse({
      dayId: params.dayId,
      userId: params.userId,
      nowMs,
    });
  }

  async buildGameStateResponse(params: {
    dayId: string;
    userId?: string;
    nowMs?: number;
  }): Promise<GameStateResponse> {
    const nowMs = params.nowMs ?? Date.now();
    const prompt = await this.maybeLazySettle(params.dayId, nowMs);
    if (!prompt) {
      throw new GuessValidationError('Round not found.', 404);
    }

    const isLoggedIn = Boolean(params.userId);
    const settlesAt = prompt.createdAt + ROUND_DURATION_MS;

    const [userRecord, userStats] = params.userId
      ? await Promise.all([
          this.getUserGuess(params.dayId, params.userId),
          this.getUserStats(params.userId),
        ])
      : [null, null];

    const hasPlayed = Boolean(userRecord);

    let totalPlayers = 0;
    let rankedClusters: SettledCluster[] = [];

    if (prompt.status === 'settled') {
      const snapshot =
        (await this.getSettledSnapshot(params.dayId)) ??
        (await this.settleDay(params.dayId, nowMs));
      totalPlayers = snapshot?.totalPlayers ?? 0;
      rankedClusters = snapshot?.clusters ?? [];
    } else {
      const totalStr = await this.redis.get(keys.totalPlayers(params.dayId));
      totalPlayers = Number(totalStr) || 0;
      if (hasPlayed) {
        const live = await this.loadLiveClusters(params.dayId);
        totalPlayers = live.totalPlayers;
        rankedClusters = live.clusters;
      }
    }

    // Security rule: NEVER expose any top words or percentages when unplayed or logged out
    let leaderboard: LeaderboardEntry[] = [];
    if (isLoggedIn && hasPlayed && userRecord) {
      const top5 = rankedClusters.slice(0, 5);
      leaderboard = top5.map((entry) => {
        const isUserGuess = entry.clusterId === userRecord.clusterId;
        const shouldReveal =
          prompt.status === 'settled' || entry.rank === 1 || isUserGuess;

        return {
          rank: entry.rank,
          clusterId: shouldReveal ? entry.clusterId : `masked-${entry.rank}`,
          label: shouldReveal ? entry.label : '???',
          variants: shouldReveal ? entry.variants : [],
          percent: entry.percent,
          votes: shouldReveal ? entry.votes : 0,
          masked: !shouldReveal,
          isUserGuess,
        };
      });
    }

    let userResult: UserResult | undefined;
    if (isLoggedIn && hasPlayed && userRecord) {
      const liveOrSettledCluster = rankedClusters.find(
        (c) => c.clusterId === userRecord.clusterId
      );

      if (userRecord.isLateEntry) {
        userResult = {
          rawGuess: userRecord.rawGuess,
          clusterLabel: userRecord.clusterLabel,
          rank: userRecord.rank,
          matchPercent: userRecord.matchPercent,
          basePoints: 0,
          bonusPoints: userRecord.bonusPoints,
          totalPoints: userRecord.totalPoints,
          isLateEntry: true,
          sharedComment: userRecord.sharedComment,
        };
      } else {
        const effectiveRank = liveOrSettledCluster?.rank ?? userRecord.rank;
        const effectivePercent = liveOrSettledCluster?.percent ?? userRecord.matchPercent;
        const score = calculateScore(effectivePercent, effectiveRank, false);
        userResult = {
          rawGuess: userRecord.rawGuess,
          clusterLabel: liveOrSettledCluster?.label ?? userRecord.clusterLabel,
          rank: effectiveRank,
          matchPercent: effectivePercent,
          basePoints: score.basePoints,
          bonusPoints: score.bonusPoints,
          totalPoints: score.totalPoints,
          isLateEntry: false,
          sharedComment: userRecord.sharedComment,
        };
      }
    }

    return {
      postStatus: prompt.status,
      dayId: params.dayId,
      dayNumber: prompt.dayNumber,
      question: prompt.question,
      totalPlayers,
      settlesAt,
      isLoggedIn,
      hasPlayed,
      userResult,
      leaderboard,
      userStats: userStats
        ? {
            currentStreak: userStats.currentStreak,
            maxStreak: userStats.maxStreak,
            totalPlayed: userStats.totalPlayed,
            totalPoints: userStats.totalPoints,
          }
        : undefined,
    };
  }

  async markCommentShared(
    dayId: string,
    userId: string,
    commentId?: string
  ): Promise<void> {
    await this.redis.hSet(keys.userGuess(dayId, userId), { sharedComment: '1' });
    await this.redis.expire(keys.userGuess(dayId, userId), TTL_30_DAYS_SEC);
    if (commentId) {
      await this.redis.set(
        keys.commentMap(commentId),
        JSON.stringify({ dayId, userId }),
        { expiration: expiresInSeconds(TTL_30_DAYS_SEC) }
      );
    }
  }

  async handleCommentDeleted(commentId: string): Promise<void> {
    const mapped = await this.redis.get(keys.commentMap(commentId));
    if (mapped) {
      try {
        const { dayId, userId } = JSON.parse(mapped) as {
          dayId: string;
          userId: string;
        };
        const existing = await this.getUserGuess(dayId, userId);
        if (existing) {
          await this.redis.hSet(keys.userGuess(dayId, userId), {
            sharedComment: '0',
          });
          await this.redis.expire(
            keys.userGuess(dayId, userId),
            TTL_30_DAYS_SEC
          );
        }
      } catch {
        // Ignore malformed mapping
      }
      await this.redis.del(keys.commentMap(commentId));
    }

    const activeDay = await this.getActiveDay();
    if (activeDay) {
      const prompt = await this.getPrompt(activeDay);
      if (prompt && prompt.stickyCommentId === commentId) {
        await this.setStickyCommentId(activeDay, '');
      }
    }
  }

  async handlePostDeleted(postId: string): Promise<void> {
    const dayId = await this.getDayIdForPost(postId);
    await this.redis.del(keys.postMap(postId));
    if (!dayId) return;

    const clusters = await this.redis.zRange(keys.votes(dayId), 0, -1, {
      by: 'rank',
    });
    const keysToDelete = [
      keys.prompt(dayId),
      keys.votes(dayId),
      keys.clusterMeta(dayId),
      keys.totalPlayers(dayId),
      keys.settled(dayId),
      keys.reports(dayId),
      ...clusters.map((c) => keys.variants(dayId, c.member)),
    ];
    if (keysToDelete.length > 0) {
      await this.redis.del(...keysToDelete);
    }
  }

  async recordReport(params: {
    dayId: string;
    userId: string;
    clusterId: string;
    reason: string;
    nowMs?: number;
  }): Promise<void> {
    const nowMs = params.nowMs ?? Date.now();
    const reportId = `${nowMs}:${params.userId}:${params.clusterId}`;
    await this.redis.hSet(keys.reports(params.dayId), {
      [reportId]: JSON.stringify({
        userId: params.userId,
        clusterId: params.clusterId,
        reason: params.reason.slice(0, 200),
        timestamp: nowMs,
      }),
    });
    await this.redis.expire(keys.reports(params.dayId), TTL_30_DAYS_SEC);
  }

  async enqueuePrompt(question: string, category: PromptCategory): Promise<QueuedPrompt> {
    const item: QueuedPrompt = {
      id: `community-${Date.now()}`,
      question: question.trim(),
      category,
      queuedAt: Date.now(),
    };
    await this.redis.zAdd(keys.promptQueue(), {
      member: JSON.stringify(item),
      score: item.queuedAt,
    });
    return item;
  }

  async dequeuePrompt(): Promise<QueuedPrompt | null> {
    const items = await this.redis.zRange(keys.promptQueue(), 0, 0, {
      by: 'rank',
    });
    if (items.length === 0) return null;
    await this.redis.zRem(keys.promptQueue(), [items[0].member]);
    try {
      return JSON.parse(items[0].member) as QueuedPrompt;
    } catch {
      return null;
    }
  }

  async acquireDailyPostLock(dateStr: string): Promise<boolean> {
    const existing = await this.redis.get(keys.postedLock(dateStr));
    if (existing) return false;
    const result = await this.redis.set(keys.postedLock(dateStr), '1', {
      nx: true,
      expiration: expiresInSeconds(TTL_48_HOURS_SEC),
    });
    return result === 'OK';
  }

  async getActiveDay(): Promise<string | undefined> {
    return this.redis.get(keys.activeDay());
  }

  async setActiveDay(dayId: string): Promise<void> {
    await this.redis.set(keys.activeDay(), dayId, {
      expiration: expiresInSeconds(TTL_60_DAYS_SEC),
    });
  }

  async settleYesterdayIfNeeded(todayStr: string): Promise<void> {
    const activeDay = await this.getActiveDay();
    if (activeDay && activeDay !== todayStr) {
      await this.settleDay(activeDay);
    }
    const yesterdayStr = getPreviousDayId(todayStr);
    if (yesterdayStr) {
      await this.settleDay(yesterdayStr);
    }
  }
}
