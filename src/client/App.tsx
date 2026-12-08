import { useState } from 'react';
import { showLoginPrompt, showToast } from '@devvit/web/client';
import { Flag, Lock, LogIn, Sparkles } from 'lucide-react';
import { FinalBoard } from './components/FinalBoard';
import { GuessForm } from './components/GuessForm';
import { Header } from './components/Header';
import { PartialBoard } from './components/PartialBoard';
import { ReportModal } from './components/ReportModal';
import { ShareButton } from './components/ShareButton';
import { UserScoreCard } from './components/UserScoreCard';
import { useGameState } from './hooks/useGameState';

function LockedBoardPreview({ isSettled }: { isSettled: boolean }) {
  return (
    <div className="flex flex-col gap-1.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((rank) => (
        <div
          key={rank}
          className="flex h-[38px] items-center justify-between rounded-xl border border-[#E5DFD5] bg-[#EFEAE2]/65 px-2.5"
        >
          <div className="flex items-center gap-2">
            <span className="font-mono-num flex h-5 w-5 items-center justify-center rounded-md bg-[#D6CFC5] text-[11px] font-bold text-[#57534E]">
              #{rank}
            </span>
            <div
              className="h-3 rounded-full bg-[#D6CFC5]/80 blur-[2px]"
              style={{ width: `${92 - rank * 10}px` }}
            />
          </div>
          <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#78716C]">
            <Lock className="h-3 w-3" />
            <span>{isSettled ? 'Hidden until guess' : 'Locked'}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function App() {
  const {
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
  } = useGameState();

  const [reportOpen, setReportOpen] = useState(false);

  const handleShare = async () => {
    const res = await shareReceipt();
    try {
      showToast({
        text: res.message,
        appearance: res.ok ? 'success' : 'neutral',
      });
    } catch {
      // Safe fallback outside Reddit WebView
    }
  };

  const handleLoginClick = () => {
    try {
      showLoginPrompt();
    } catch {
      // Safe fallback outside Reddit WebView
    }
  };

  if (loading) {
    return (
      <main className="mx-auto flex h-[480px] max-h-[480px] w-full max-w-2xl flex-col justify-between overflow-hidden bg-[#FAF8F5] p-3">
        <div className="h-9 animate-pulse rounded-xl bg-[#EFEAE2]" />
        <div className="h-24 animate-pulse rounded-2xl bg-[#EFEAE2]" />
        <div className="flex flex-col gap-1.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-[38px] animate-pulse rounded-xl bg-[#EFEAE2]" />
          ))}
        </div>
        <div className="h-9 animate-pulse rounded-xl bg-[#EFEAE2]" />
      </main>
    );
  }

  if (!state) {
    return (
      <main className="mx-auto flex h-[480px] max-h-[480px] w-full max-w-2xl flex-col items-center justify-center overflow-hidden bg-[#FAF8F5] p-4 text-center">
        <p className="font-display text-base font-bold text-[#1C1917]">
          Unable to load CommonThread right now
        </p>
        <p className="mt-1 text-xs text-[#78716C]">{error ?? 'Please try again shortly.'}</p>
      </main>
    );
  }

  const isLive = state.postStatus === 'active';

  return (
    <main className="mx-auto flex h-[480px] max-h-[480px] w-full max-w-2xl flex-col justify-between overflow-hidden bg-[#FAF8F5] p-3 text-[#1C1917]">
      <Header
        dayNumber={state.dayNumber}
        postStatus={state.postStatus}
        totalPlayers={state.totalPlayers}
        timeLeftLabel={timeLeftLabel}
      />

      {/* STATE 1: Logged-Out Visitor */}
      {!state.isLoggedIn && (
        <>
          <section className="flex flex-1 flex-col justify-center gap-3 py-2">
            <div className="rounded-2xl border border-[#E5DFD5] bg-white px-4 py-4 text-center shadow-2xs">
              <p className="font-display text-lg font-extrabold leading-snug text-[#1C1917] sm:text-xl">
                {state.question}
              </p>
              <p className="mt-2 text-xs font-medium text-[#57534E]">
                Log in to lock in your 1-word guess and see how the crowd thinks.
              </p>
              <button
                type="button"
                onClick={handleLoginClick}
                className="mt-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#C2410C] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#9A3412]"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Log In to Play</span>
              </button>
            </div>

            <LockedBoardPreview isSettled={!isLive} />
          </section>

          <footer className="flex h-8 shrink-0 items-center justify-between text-[11px] text-[#78716C]">
            <span>Top 5 crowd answers stay hidden until you play</span>
            <span className="font-mono-num">{isLive ? timeLeftLabel : 'Round settled'}</span>
          </footer>
        </>
      )}

      {/* STATE 2 (Live Unplayed) & STATE 4 (Stale Unplayed / Late Entry) */}
      {state.isLoggedIn && !state.hasPlayed && (
        <>
          <section className="flex flex-col gap-2 pt-1">
            <div className="rounded-2xl border border-[#E5DFD5] bg-white px-3.5 py-2.5 text-center shadow-2xs">
              <h1 className="font-display text-base font-extrabold leading-tight text-[#1C1917] sm:text-lg">
                {state.question}
              </h1>
              <p className="mt-1 text-xs font-medium text-[#78716C]">
                {isLive
                  ? 'Type the 1 word most players will answer.'
                  : 'Round closed — play for Top-5 bonus points'}
              </p>
            </div>

            <GuessForm
              isLateEntry={!isLive}
              submitting={submitting}
              error={error}
              onClearError={() => setError(null)}
              onSubmit={submitGuess}
            />
          </section>

          <section className="shrink-0">
            <LockedBoardPreview isSettled={!isLive} />
          </section>

          <footer className="flex h-7 shrink-0 items-center justify-between text-[11px] text-[#78716C]">
            <span>
              {isLive
                ? '1 guess per player · #1 revealed immediately'
                : 'Late guesses do not alter finalized percentages'}
            </span>
            <span className="font-mono-num font-semibold text-[#57534E]">
              {isLive ? timeLeftLabel : 'Top-5 Bonus Only'}
            </span>
          </footer>
        </>
      )}

      {/* STATE 3 (Live Played - Partial Reveal) & STATE 5 (Stale Played - Full Board) */}
      {state.isLoggedIn && state.hasPlayed && state.userResult && (
        <>
          <UserScoreCard
            question={state.question}
            postStatus={state.postStatus}
            userResult={state.userResult}
            userStats={state.userStats}
            animateFlip={justPlayed}
          />

          <section className="shrink-0">
            {isLive ? (
              <PartialBoard
                entries={state.leaderboard}
                timeLeftLabel={timeLeftLabel}
              />
            ) : (
              <FinalBoard entries={state.leaderboard} />
            )}
          </section>

          <footer className="flex h-10 shrink-0 items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShareButton
                sharedComment={state.userResult.sharedComment}
                sharing={sharing}
                onShare={handleShare}
              />
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                title="Report inappropriate word"
                aria-label="Report inappropriate word"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#E5DFD5] bg-white text-[#78716C] transition hover:border-[#C2410C]/40 hover:text-[#C2410C]"
              >
                <Flag className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-[#57534E]">
              <Sparkles className="h-3.5 w-3.5 text-[#C2410C]" />
              <span className="font-mono-num font-semibold">
                {state.userStats
                  ? `${state.userStats.totalPoints} total pts`
                  : `${state.userResult.totalPoints} pts`}
              </span>
            </div>
          </footer>
        </>
      )}

      {reportOpen && state.hasPlayed && (
        <ReportModal
          entries={state.leaderboard}
          onClose={() => setReportOpen(false)}
          onSubmit={submitReport}
        />
      )}
    </main>
  );
}
export default App;
