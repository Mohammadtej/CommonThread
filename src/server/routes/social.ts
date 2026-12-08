import { Router } from 'express';
import { context, reddit, redis } from '@devvit/web/server';
import type { T1, T3 } from '@devvit/shared-types/tid.js';
import { emitJourneyEvent } from '../services/journeys';
import { RedisStore } from '../services/redisStore';

export const STICKY_THREAD_TEXT =
  'Spoiler Receipts Thread — open replies at your own risk! Keep top-level comments for discussion.';

export const socialRouter = Router();

socialRouter.post('/share-comment', async (_req, res) => {
  try {
    const userId = context.userId;
    if (!userId) {
      res.status(401).json({ error: 'Please log in to post a spoiler receipt.' });
      return;
    }

    const postId = context.postId;
    if (!postId) {
      res.status(400).json({ error: 'Missing postId in request context.' });
      return;
    }

    const store = new RedisStore(redis);
    const dayId = await store.getDayIdForPost(postId);
    if (!dayId) {
      res.status(404).json({ error: 'Round not found.' });
      return;
    }

    const userGuess = await store.getUserGuess(dayId, userId);
    if (!userGuess) {
      res.status(400).json({ error: 'Lock in your guess before posting a spoiler receipt.' });
      return;
    }

    if (userGuess.sharedComment) {
      res.status(409).json({ error: 'Spoiler receipt already posted for this round.' });
      return;
    }

    const prompt = await store.getPrompt(dayId);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt metadata missing.' });
      return;
    }

    let stickyCommentId = prompt.stickyCommentId;
    if (!stickyCommentId) {
      const sticky = await reddit.submitComment({
        id: postId as T3,
        text: STICKY_THREAD_TEXT,
        runAs: 'APP',
      });
      await sticky.distinguish(true);
      stickyCommentId = sticky.id;
      await store.setStickyCommentId(dayId, stickyCommentId);
    }

    const state = await store.buildGameStateResponse({ dayId, userId });
    const result = state.userResult;
    const matchPercent = result ? result.matchPercent : userGuess.matchPercent;
    const totalPoints = result ? result.totalPoints : userGuess.totalPoints;

    const receiptText = `CommonThread Day #${prompt.dayNumber} Guess: >!${userGuess.rawGuess}!< — Match: ${matchPercent}% | Score: ${totalPoints} pts`;

    const reply = await reddit.submitComment({
      id: stickyCommentId as T1,
      text: receiptText,
      runAs: 'USER',
    });

    await store.markCommentShared(dayId, userId, reply.id);
    await emitJourneyEvent('receipt_shared', {
      dayId,
      userId,
      actionDetails: String(prompt.dayNumber),
    });

    res.json({ ok: true, commentId: reply.id });
  } catch (err) {
    console.error('POST /api/share-comment failed:', err);
    res.status(500).json({ error: 'Could not post spoiler receipt right now.' });
  }
});
