import { useCallback, useEffect, useState } from 'react';
import type { GameStateResponse } from '../../shared/api';

export function formatTimeRemaining(settlesAt: number, nowMs: number): string {
  const diff = Math.max(0, settlesAt - nowMs);
  if (diff === 0) return 'Settling...';
  const totalMinutes = Math.floor(diff / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${Math.max(1, minutes)}m left`;
}

export function useGameState() {
  const [state, setState] = useState<GameStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justPlayed, setJustPlayed] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const fetchState = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch('/api/state', { credentials: 'same-origin' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not load game state.');
      }
      setState(data as GameStateResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load round.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  // Re-fetch automatically when countdown hits 0 so Live transitions to Settled
  useEffect(() => {
    if (!state || state.postStatus !== 'active') return;
    const msLeft = state.settlesAt - nowMs;
    if (msLeft <= 0) {
      void fetchState();
    }
  }, [state, nowMs, fetchState]);

  const submitGuess = useCallback(async (guess: string): Promise<boolean> => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ guess }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Could not submit guess.');
        return false;
      }
      setJustPlayed(true);
      setState(data as GameStateResponse);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error submitting guess.');
      return false;
    } finally {
      setSubmitting(false);
    }
  }, []);

  const shareReceipt = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    setSharing(true);
    try {
      const res = await fetch('/api/share-comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, message: data?.error || 'Could not post spoiler receipt.' };
      }
      setState((prev) =>
        prev && prev.userResult
          ? {
              ...prev,
              userResult: {
                ...prev.userResult,
                sharedComment: true,
              },
            }
          : prev
      );
      return { ok: true, message: 'Spoiler receipt posted to thread!' };
    } catch {
      return { ok: false, message: 'Could not post spoiler receipt.' };
    } finally {
      setSharing(false);
    }
  }, []);

  const submitReport = useCallback(
    async (clusterId: string, reason: string): Promise<{ ok: boolean; message: string }> => {
      try {
        const res = await fetch('/api/report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ clusterId, reason }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, message: data?.error || 'Could not submit report.' };
        }
        return { ok: true, message: 'Flagged for moderator review.' };
      } catch {
        return { ok: false, message: 'Could not submit report.' };
      }
    },
    []
  );

  const timeLeftLabel = state ? formatTimeRemaining(state.settlesAt, nowMs) : '';

  return {
    state,
    loading,
    submitting,
    sharing,
    error,
    setError,
    justPlayed,
    timeLeftLabel,
    submitGuess,
    shareReceipt,
    submitReport,
  };
}
