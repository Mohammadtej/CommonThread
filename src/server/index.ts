import express from 'express';
import { context, createServer, getServerPort, reddit, redis } from '@devvit/web/server';
import type {
  FormRequest,
  OnCommentDeleteRequest,
  OnPostDeleteRequest,
  UiResponse,
} from '@devvit/web/shared';
import { gameRouter } from './routes/game';
import { reportRouter } from './routes/report';
import { socialRouter, STICKY_THREAD_TEXT } from './routes/social';
import { containsProfanity } from './services/profanityList';
import { RedisStore } from './services/redisStore';
import { getSeedPromptByIndex } from './services/seedData';
import type { PromptCategory } from './types/api';

const ALLOWED_CATEGORIES: PromptCategory[] = [
  'Everyday Habits',
  'Mild Hot Takes',
  'Food & Lifestyle',
  'Work/Study',
  'Pop Culture',
];

const app = express();
app.use(express.json());

app.use('/api', gameRouter);
app.use('/api', socialRouter);
app.use('/api', reportRouter);

async function resolveSubredditName(): Promise<string> {
  if (context.subredditName) return context.subredditName;
  const sub = await reddit.getCurrentSubreddit();
  return sub.name;
}

async function createStickyReceiptsComment(postId: string): Promise<string> {
  const comment = await reddit.submitComment({
    id: postId as `t3_${string}`,
    text: STICKY_THREAD_TEXT,
    runAs: 'APP',
  });
  await comment.distinguish(true);
  return comment.id;
}

// Daily Scheduler (14:00 UTC)
app.post('/internal/scheduler/daily-post', async (_req, res) => {
  try {
    const todayStr = new Date().toISOString().slice(0, 10);
    const store = new RedisStore(redis);

    const locked = await store.acquireDailyPostLock(todayStr);
    if (!locked) {
      res.json({ ok: true, skipped: true });
      return;
    }

    await store.settleYesterdayIfNeeded(todayStr);

    const dayNumber = await store.nextDayNumber();
    const queued = await store.dequeuePrompt();
    const fallbackSeed = getSeedPromptByIndex(dayNumber);

    const promptId = queued?.id ?? fallbackSeed.id;
    const question = queued?.question ?? fallbackSeed.question;
    const category = queued?.category ?? fallbackSeed.category;

    const subredditName = await resolveSubredditName();
    const post = await reddit.submitCustomPost({
      subredditName,
      title: `CommonThread Day #${dayNumber}: ${question}`,
      entry: 'default',
      textFallback: {
        text: `CommonThread Day #${dayNumber} — ${question}`,
      },
    });

    const stickyCommentId = await createStickyReceiptsComment(post.id);

    await store.createEmptyRound({
      dayId: todayStr,
      dayNumber,
      id: promptId,
      question,
      category,
      stickyCommentId,
    });
    await store.bindPostToDay(post.id, todayStr);
    await store.setActiveDay(todayStr);

    res.json({ ok: true, postId: post.id, dayId: todayStr });
  } catch (err) {
    console.error('Daily scheduler failed:', err);
    res.status(500).json({ error: 'Daily scheduler failed' });
  }
});

// Mod Menu 1: Create Demo CommonThread Post
app.post('/internal/menu/create-demo-post', async (_req, res) => {
  try {
    const store = new RedisStore(redis);
    const dayNumber = await store.nextDayNumber();
    const dayId = `demo-${Date.now()}`;
    const seed = getSeedPromptByIndex(dayNumber);

    const subredditName = await resolveSubredditName();
    const post = await reddit.submitCustomPost({
      subredditName,
      title: `CommonThread Day #${dayNumber}: ${seed.question}`,
      entry: 'default',
      textFallback: {
        text: `CommonThread Day #${dayNumber} — ${seed.question}`,
      },
    });

    const stickyCommentId = await createStickyReceiptsComment(post.id);
    await store.createSeededRound({
      dayId,
      dayNumber,
      seed,
      stickyCommentId,
    });
    await store.bindPostToDay(post.id, dayId);

    const response: UiResponse = {
      navigateTo: post.url,
      showToast: {
        text: `Created CommonThread Day #${dayNumber} demo post!`,
        appearance: 'success',
      },
    };
    res.json(response);
  } catch (err) {
    console.error('Create demo post failed:', err);
    const response: UiResponse = {
      showToast: 'Could not create CommonThread demo post.',
    };
    res.json(response);
  }
});

// Mod Menu 2: Queue Community Prompt (opens Devvit Form)
app.post('/internal/menu/queue-prompt', (_req, res) => {
  const response: UiResponse = {
    showForm: {
      name: 'queuePromptForm',
      form: {
        title: 'Queue Community Prompt',
        description: 'Add a vetted question to the CommonThread daily prompt queue.',
        acceptLabel: 'Queue Prompt',
        cancelLabel: 'Cancel',
        fields: [
          {
            type: 'string',
            name: 'question',
            label: 'Daily Question',
            helpText: 'Short prompt expecting a 1-word crowd answer (max 140 characters).',
            required: true,
          },
          {
            type: 'select',
            name: 'category',
            label: 'Category',
            required: true,
            defaultValue: ['Everyday Habits'],
            options: ALLOWED_CATEGORIES.map((cat) => ({
              label: cat,
              value: cat,
            })),
          },
        ],
      },
    },
  };
  res.json(response);
});

// Form Handler: Queue Community Prompt
app.post('/internal/form/queue-prompt', async (req, res) => {
  try {
    const values = (req.body ?? {}) as FormRequest<{
      question?: string;
      category?: string[];
    }>;

    const question = typeof values.question === 'string' ? values.question.trim() : '';
    if (!question || question.length > 140) {
      const response: UiResponse = {
        showToast: 'Prompt must be between 1 and 140 characters.',
      };
      res.json(response);
      return;
    }

    if (containsProfanity(question)) {
      const response: UiResponse = {
        showToast: 'Please keep community prompts clean and welcoming.',
      };
      res.json(response);
      return;
    }

    const rawCategory = Array.isArray(values.category) ? values.category[0] : 'Everyday Habits';
    const category: PromptCategory = ALLOWED_CATEGORIES.includes(rawCategory as PromptCategory)
      ? (rawCategory as PromptCategory)
      : 'Everyday Habits';

    const store = new RedisStore(redis);
    await store.enqueuePrompt(question, category);

    const response: UiResponse = {
      showToast: {
        text: `Queued "${question}" (${category})!`,
        appearance: 'success',
      },
    };
    res.json(response);
  } catch (err) {
    console.error('Queue prompt form failed:', err);
    const response: UiResponse = {
      showToast: 'Failed to queue prompt.',
    };
    res.json(response);
  }
});

// Trigger: PostDelete
app.post('/internal/triggers/post-delete', async (req, res) => {
  try {
    const event = (req.body ?? {}) as Partial<OnPostDeleteRequest>;
    if (event.postId) {
      const store = new RedisStore(redis);
      await store.handlePostDeleted(event.postId);
    }
  } catch (err) {
    console.error('PostDelete trigger error:', err);
  }
  res.json({});
});

// Trigger: CommentDelete
app.post('/internal/triggers/comment-delete', async (req, res) => {
  try {
    const event = (req.body ?? {}) as Partial<OnCommentDeleteRequest>;
    if (event.commentId) {
      const store = new RedisStore(redis);
      await store.handleCommentDeleted(event.commentId);
    }
  } catch (err) {
    console.error('CommentDelete trigger error:', err);
  }
  res.json({});
});

const server = createServer(app);
server.on('error', (err) => console.error('Server error:', err));
server.listen(getServerPort());
