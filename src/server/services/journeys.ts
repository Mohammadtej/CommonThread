import {
  JourneyReceiptStatus,
  TelemetryPluginDefinition,
  type TelemetryPlugin,
} from '@devvit/protos/types/devvit/plugin/telemetry/telemetry.js';
import { context, redis } from '@devvit/web/server';
import { getDevvitConfig } from '@devvit/shared-types/server/get-devvit-config.js';

const JOURNEY_TTL_SECONDS = 24 * 60 * 60;

function getTelemetryPlugin(): TelemetryPlugin | null {
  try {
    return getDevvitConfig().use<TelemetryPlugin>(TelemetryPluginDefinition);
  } catch {
    return null;
  }
}

async function getOrStartJourneyId(dayId: string, userId: string): Promise<string | null> {
  const key = `journey:${dayId}:${userId}`;
  try {
    const existing = await redis.get(key);
    if (existing) return existing;

    const plugin = getTelemetryPlugin();
    if (!plugin) return null;

    const res = await plugin.StartJourney({}, context.metadata);
    if (res.journeyId) {
      await redis.set(key, res.journeyId, {
        expiration: new Date(Date.now() + JOURNEY_TTL_SECONDS * 1000),
      });
      if (
        res.receipt &&
        res.receipt.status !== JourneyReceiptStatus.JOURNEY_RECEIPT_VALID &&
        res.receipt.status !== JourneyReceiptStatus.JOURNEY_RECEIPT_DENIED_PLAYTEST
      ) {
        console.debug('Devvit Journey StartJourney status:', res.receipt.message);
      }
      return res.journeyId;
    }
    return null;
  } catch {
    return null;
  }
}

export async function emitJourneyEvent(
  eventName: 'game_started' | 'guess_submitted' | 'receipt_shared',
  params: {
    dayId: string;
    userId?: string;
    actionDetails?: string;
    score?: number;
    isWin?: boolean;
  }
): Promise<void> {
  if (!params.userId) return;

  try {
    const plugin = getTelemetryPlugin();
    if (!plugin) return;

    const journeyId = await getOrStartJourneyId(params.dayId, params.userId);
    if (!journeyId) return;

    await plugin.JourneyInteraction(
      {
        journeyId,
        action: eventName,
        actionDetails: params.actionDetails ?? params.dayId,
      },
      context.metadata
    );

    if (eventName === 'guess_submitted') {
      await plugin.EndJourney(
        {
          journeyId,
          complete: true,
          game: {
            win: Boolean(params.isWin),
            score: params.score ?? 0,
          },
        },
        context.metadata
      );
    }
  } catch {
    // Telemetry should never block gameplay
  }
}
