import { Router } from 'express';
import { context, redis } from '@devvit/web/server';
import { GuessValidationError } from '../services/clusterEngine';
import { emitJourneyEvent } from '../services/journeys';
import { RedisStore } from '../services/redisStore';
import type { GuessRequest } from '../types/api';

export const gameRouter = Router();

gameRouter.get('/state', async (_req, res) => {
  try {
    const postId = context.postId;
    if (!postId) {
      res.status(400).json({ error: 'Missing postId in request context.' });
      return;
    }

    const store = new RedisStore(redis);
    const dayId = await store.ensureInitializedForPost(postId);
    const state = await store.buildGameStateResponse({
      dayId,
      userId: context.userId,
    });

    if (context.userId) {
      await emitJourneyEvent('game_started', {
        dayId,
        userId: context.userId,
        actionDetails: state.postStatus,
      });
    }

    res.json(state);
  } catch (err) {
    if (err instanceof GuessValidationError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    console.error('GET /api/state failed:', err);
    res.status(500).json({ error: 'Failed to load CommonThread round.' });
  }
});

gameRouter.post('/guess', async (req, res) => {
  try {
    const userId = context.userId;
    if (!userId) {
      res.status(401).json({ error: 'Please log in to lock in your guess.' });
      return;
    }

    const postId = context.postId;
    if (!postId) {
      res.status(400).json({ error: 'Missing postId in request context.' });
      return;
    }

    const body = (req.body ?? {}) as Partial<GuessRequest>;
    if (typeof body.guess !== 'string') {
      res.status(400).json({ error: 'Please enter a guess.' });
      return;
    }

    const store = new RedisStore(redis);
    const dayId = await store.ensureInitializedForPost(postId);
    const updatedState = await store.submitGuess({
      dayId,
      userId,
      rawGuess: body.guess,
    });

    await emitJourneyEvent('guess_submitted', {
      dayId,
      userId,
      actionDetails: updatedState.userResult?.isLateEntry ? 'late' : 'live',
      score: updatedState.userResult?.totalPoints ?? 0,
      isWin: (updatedState.userResult?.rank ?? 99) <= 5,
    });

    res.json(updatedState);
  } catch (err) {
    if (err instanceof GuessValidationError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    console.error('POST /api/guess failed:', err);
    res.status(500).json({ error: 'Failed to lock in your guess.' });
  }
});
