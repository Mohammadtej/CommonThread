import { Router } from 'express';
import { context, redis } from '@devvit/web/server';
import { RedisStore } from '../services/redisStore';
import type { ReportRequest } from '../types/api';

export const reportRouter = Router();

reportRouter.post('/report', async (req, res) => {
  try {
    const userId = context.userId;
    if (!userId) {
      res.status(401).json({ error: 'Please log in to submit a report.' });
      return;
    }

    const postId = context.postId;
    if (!postId) {
      res.status(400).json({ error: 'Missing postId in request context.' });
      return;
    }

    const body = (req.body ?? {}) as Partial<ReportRequest>;
    const clusterId = typeof body.clusterId === 'string' ? body.clusterId.trim() : '';
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';

    if (!clusterId || !reason) {
      res.status(400).json({ error: 'Please select an answer and reason to report.' });
      return;
    }

    const store = new RedisStore(redis);
    const dayId = await store.getDayIdForPost(postId);
    if (!dayId) {
      res.status(404).json({ error: 'Round not found.' });
      return;
    }

    await store.recordReport({
      dayId,
      userId,
      clusterId,
      reason,
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/report failed:', err);
    res.status(500).json({ error: 'Failed to submit report.' });
  }
});
