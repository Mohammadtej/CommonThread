import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseAppConfig } from '@devvit/shared-types/schemas/config-file.v1.js';
import type { RedisClient } from '@devvit/web/server';
import {
  formatClusterDisplay,
  GuessValidationError,
  normalizeAndFilterGuess,
  resolveClusterFromCandidates,
} from '../services/clusterEngine';
import {
  calculateScore,
  sortClustersForRanking,
  updateUserStats,
} from '../services/scoring';
import { RedisStore, ROUND_DURATION_MS, TTL_30_DAYS_SEC } from '../services/redisStore';
import { SEED_PROMPTS } from '../services/seedData';

function createMockRedis(): { client: RedisClient; ttls: Map<string, number> } {
  const strings = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();
  const zsets = new Map<string, Map<string, number>>();
  const ttls = new Map<string, number>();

  const client = {
    async get(key: string) {
      return strings.get(key);
    },
    async set(key: string, value: string, opts?: { nx?: boolean; expiration?: Date }) {
      if (opts?.nx && strings.has(key)) return '';
      strings.set(key, value);
      if (opts?.expiration) {
        ttls.set(key, Math.round((opts.expiration.getTime() - Date.now()) / 1000));
      }
      return 'OK';
    },
    async del(...keys: string[]) {
      for (const k of keys) {
        strings.delete(k);
        hashes.delete(k);
        zsets.delete(k);
        ttls.delete(k);
      }
    },
    async expire(key: string, seconds: number) {
      ttls.set(key, seconds);
    },
    async incrBy(key: string, value: number) {
      const next = (Number(strings.get(key)) || 0) + value;
      strings.set(key, String(next));
      return next;
    },
    async hSet(key: string, fieldValues: Record<string, string>) {
      let map = hashes.get(key);
      if (!map) {
        map = new Map();
        hashes.set(key, map);
      }
      let added = 0;
      for (const [f, v] of Object.entries(fieldValues)) {
        if (!map.has(f)) added += 1;
        map.set(f, v);
      }
      return added;
    },
    async hGetAll(key: string) {
      const map = hashes.get(key);
      if (!map) return {};
      return Object.fromEntries(map.entries());
    },
    async hIncrBy(key: string, field: string, value: number) {
      let map = hashes.get(key);
      if (!map) {
        map = new Map();
        hashes.set(key, map);
      }
      const next = (Number(map.get(field)) || 0) + value;
      map.set(field, String(next));
      return next;
    },
    async zAdd(key: string, ...members: Array<{ member: string; score: number }>) {
      let map = zsets.get(key);
      if (!map) {
        map = new Map();
        zsets.set(key, map);
      }
      let added = 0;
      for (const m of members) {
        if (!map.has(m.member)) added += 1;
        map.set(m.member, m.score);
      }
      return added;
    },
    async zIncrBy(key: string, member: string, value: number) {
      let map = zsets.get(key);
      if (!map) {
        map = new Map();
        zsets.set(key, map);
      }
      const next = (map.get(member) || 0) + value;
      map.set(member, next);
      return next;
    },
    async zRange(
      key: string,
      start: number,
      stop: number,
      options?: { reverse?: boolean; by?: string }
    ) {
      const map = zsets.get(key);
      if (!map) return [];
      const entries = Array.from(map.entries()).map(([member, score]) => ({
        member,
        score,
      }));
      entries.sort((a, b) => (options?.reverse ? b.score - a.score : a.score - b.score));
      const end = stop < 0 ? entries.length + stop + 1 : stop + 1;
      return entries.slice(start, end);
    },
    async zRem(key: string, members: string[]) {
      const map = zsets.get(key);
      if (!map) return 0;
      let removed = 0;
      for (const m of members) {
        if (map.delete(m)) removed += 1;
      }
      return removed;
    },
  } as unknown as RedisClient;

  return { client, ttls };
}

describe('devvit.json configuration', () => {
  it('validates against the Devvit v1 config schema', () => {
    const raw = readFileSync(path.resolve(process.cwd(), 'devvit.json'), 'utf8');
    const parsed = parseAppConfig(raw, false);
    expect(parsed.name).toBe('commonthread');
    expect(parsed.permissions.redis).toBe(true);
    expect(parsed.permissions.journeys).toBe(true);
    expect(parsed.scheduler?.tasks['daily-commonthread-post']?.cron).toBe('0 14 * * *');
  });
});

describe('clusterEngine 4-step waterfall', () => {
  it('normalizes articles and singularization accurately', () => {
    expect(normalizeAndFilterGuess('  The Taxes! ').canonical).toBe('tax');
    expect(normalizeAndFilterGuess('a movies').canonical).toBe('movie');
    expect(normalizeAndFilterGuess('FOXES').canonical).toBe('fox');
    expect(normalizeAndFilterGuess('dogs').canonical).toBe('dog');
  });

  it('rejects profanity, empty input, >25 chars, and >3 words', () => {
    expect(() => normalizeAndFilterGuess('   ')).toThrow(GuessValidationError);
    expect(() => normalizeAndFilterGuess('a'.repeat(26))).toThrow(GuessValidationError);
    expect(() => normalizeAndFilterGuess('one two three four')).toThrow(GuessValidationError);
    expect(() => normalizeAndFilterGuess('shit')).toThrow('Please choose a different word');
  });

  it('merges synsets (sofa -> couch) without merging sibling concepts (fox vs cat)', () => {
    const candidates = [
      { clusterId: 'couch', votes: 10, createdAt: 100 },
      { clusterId: 'cat', votes: 8, createdAt: 101 },
    ];

    const sofaRes = resolveClusterFromCandidates('sofa', candidates);
    expect(sofaRes.clusterId).toBe('couch');
    expect(sofaRes.matchedBy).toBe('synset');

    const foxRes = resolveClusterFromCandidates('fox', candidates);
    expect(foxRes.clusterId).toBe('fox');
    expect(foxRes.matchedBy).toBe('new');
  });

  it('applies Levenshtein distance <= 1 typo fallback only for length >= 5', () => {
    const candidates = [
      { clusterId: 'coffee', votes: 15, createdAt: 100 },
      { clusterId: 'tea', votes: 5, createdAt: 101 },
    ];

    const typo = resolveClusterFromCandidates('cofee', candidates);
    expect(typo.clusterId).toBe('coffee');
    expect(typo.matchedBy).toBe('typo');

    // Short 3-char word 'sea' is distance 1 from 'tea', must NOT typo-merge because length < 5
    const shortWord = resolveClusterFromCandidates('sea', candidates);
    expect(shortWord.clusterId).toBe('sea');
    expect(shortWord.matchedBy).toBe('new');
  });

  it('displays most-voted variant as headline and up to 2 secondary variants', () => {
    const display = formatClusterDisplay('couch', {
      sofa: 5,
      couch: 16,
      loveseat: 2,
      futon: 1,
    });
    expect(display.label).toBe('COUCH');
    expect(display.variants).toEqual(['sofa', 'loveseat']);
  });
});

describe('scoring and streak engine', () => {
  it('computes live vs late-entry scores and Top-5 bonuses correctly', () => {
    expect(calculateScore(34.2, 1, false)).toEqual({
      basePoints: 342,
      bonusPoints: 150,
      totalPoints: 492,
    });
    expect(calculateScore(20.0, 3, false)).toEqual({
      basePoints: 200,
      bonusPoints: 75,
      totalPoints: 275,
    });
    expect(calculateScore(10.0, 5, false)).toEqual({
      basePoints: 100,
      bonusPoints: 40,
      totalPoints: 140,
    });
    expect(calculateScore(34.2, 1, true)).toEqual({
      basePoints: 0,
      bonusPoints: 150,
      totalPoints: 150,
    });
    expect(calculateScore(2.0, 6, true)).toEqual({
      basePoints: 0,
      bonusPoints: 0,
      totalPoints: 0,
    });
  });

  it('breaks ties by earliest creation timestamp then alphabetically', () => {
    const sorted = sortClustersForRanking([
      { clusterId: 'zebra', votes: 5, createdAt: 100 },
      { clusterId: 'alpha', votes: 5, createdAt: 100 },
      { clusterId: 'early', votes: 5, createdAt: 50 },
    ]);
    expect(sorted.map((s) => s.clusterId)).toEqual(['early', 'alpha', 'zebra']);
  });

  it('increments streak only on consecutive live days', () => {
    const day1 = updateUserStats(null, {
      dayId: '2026-12-05',
      rank: 2,
      totalPoints: 200,
      isLateEntry: false,
    });
    expect(day1.currentStreak).toBe(1);

    const day2 = updateUserStats(day1, {
      dayId: '2026-12-06',
      rank: 1,
      totalPoints: 400,
      isLateEntry: false,
    });
    expect(day2.currentStreak).toBe(2);
    expect(day2.maxStreak).toBe(2);

    const lateDay = updateUserStats(day2, {
      dayId: '2026-12-01',
      rank: 4,
      totalPoints: 40,
      isLateEntry: true,
    });
    expect(lateDay.currentStreak).toBe(2);
    expect(lateDay.totalPlayed).toBe(3);
  });
});

describe('RedisStore gameplay state machine & security rules', () => {
  it('never leaks top words or percentages before playing, then reveals #1 and user rank on live guess', async () => {
    const { client, ttls } = createMockRedis();
    const store = new RedisStore(client);
    const t0 = 1_700_000_000_000;

    await store.createSeededRound({
      dayId: '2026-12-06',
      dayNumber: 1,
      seed: SEED_PROMPTS[1], // couch=21, rug=8, recliner=9, floor=6, beanbag=4, chair=3
      createdAt: t0,
    });
    await store.bindPostToDay('t3_demo1', '2026-12-06');

    const loggedOut = await store.buildGameStateResponse({
      dayId: '2026-12-06',
      nowMs: t0 + 1000,
    });
    expect(loggedOut.isLoggedIn).toBe(false);
    expect(loggedOut.leaderboard).toEqual([]);

    const unplayed = await store.buildGameStateResponse({
      dayId: '2026-12-06',
      userId: 't2_user1',
      nowMs: t0 + 1000,
    });
    expect(unplayed.hasPlayed).toBe(false);
    expect(unplayed.leaderboard).toEqual([]);

    // User guesses "floor" (moves 6 -> 7, placing #4 behind couch=21, recliner=9, rug=8)
    const afterGuess = await store.submitGuess({
      dayId: '2026-12-06',
      userId: 't2_user1',
      rawGuess: 'floor',
      nowMs: t0 + 2000,
    });
    expect(afterGuess.hasPlayed).toBe(true);
    expect(afterGuess.userResult?.rank).toBe(4);
    expect(afterGuess.leaderboard[0].masked).toBe(false);
    expect(afterGuess.leaderboard[0].label).toBe('COUCH');
    // #2 and #3 are masked
    expect(afterGuess.leaderboard[1].masked).toBe(true);
    expect(afterGuess.leaderboard[1].label).toBe('???');
    expect(afterGuess.leaderboard[2].masked).toBe(true);
    expect(afterGuess.leaderboard[2].label).toBe('???');
    // #4 is user's own guess -> revealed!
    expect(afterGuess.leaderboard[3].masked).toBe(false);
    expect(afterGuess.leaderboard[3].label).toBe('FLOOR');
    expect(afterGuess.leaderboard[3].isUserGuess).toBe(true);
    // #5 is masked
    expect(afterGuess.leaderboard[4].masked).toBe(true);

    // 30-day TTL check
    expect(ttls.get('user:2026-12-06:t2_user1')).toBe(TTL_30_DAYS_SEC);
    expect(ttls.get('user_stats:t2_user1')).toBe(TTL_30_DAYS_SEC);

    // Duplicate guess rejected
    await expect(
      store.submitGuess({
        dayId: '2026-12-06',
        userId: 't2_user1',
        rawGuess: 'couch',
        nowMs: t0 + 3000,
      })
    ).rejects.toThrow(GuessValidationError);
  });

  it('lazily settles after 24h and scores late entries without mutating finalized votes', async () => {
    const { client } = createMockRedis();
    const store = new RedisStore(client);
    const t0 = 1_700_000_000_000;

    await store.createSeededRound({
      dayId: '2026-12-05',
      dayNumber: 2,
      seed: SEED_PROMPTS[0],
      createdAt: t0,
    });

    const beforeTotal = (await store.buildGameStateResponse({
      dayId: '2026-12-05',
      userId: 't2_late',
      nowMs: t0 + ROUND_DURATION_MS + 1000,
    })).totalPlayers;

    const staleUnplayed = await store.buildGameStateResponse({
      dayId: '2026-12-05',
      userId: 't2_late',
      nowMs: t0 + ROUND_DURATION_MS + 2000,
    });
    expect(staleUnplayed.postStatus).toBe('settled');
    expect(staleUnplayed.leaderboard).toEqual([]);

    const latePlayed = await store.submitGuess({
      dayId: '2026-12-05',
      userId: 't2_late',
      rawGuess: 'espresso', // merges to coffee (#2)
      nowMs: t0 + ROUND_DURATION_MS + 3000,
    });

    expect(latePlayed.postStatus).toBe('settled');
    expect(latePlayed.totalPlayers).toBe(beforeTotal);
    expect(latePlayed.userResult?.isLateEntry).toBe(true);
    expect(latePlayed.userResult?.basePoints).toBe(0);
    expect(latePlayed.userResult?.bonusPoints).toBe(75);
    expect(latePlayed.userResult?.totalPoints).toBe(75);
    expect(latePlayed.leaderboard.every((entry) => !entry.masked)).toBe(true);
  });
});
