import { Flame } from 'lucide-react';
import type { PostStatus, UserResult, UserStatsSummary } from '../../shared/api';

interface UserScoreCardProps {
  question: string;
  postStatus: PostStatus;
  userResult: UserResult;
  userStats?: UserStatsSummary;
  animateFlip: boolean;
}

export function UserScoreCard({
  question,
  postStatus,
  userResult,
  userStats,
  animateFlip,
}: UserScoreCardProps) {
  const isLive = postStatus === 'active';
  const normalizedRawUpper = userResult.rawGuess.toUpperCase();
  const wasMerged =
    userResult.clusterLabel &&
    userResult.clusterLabel !== normalizedRawUpper &&
    userResult.matchPercent > 0;

  return (
    <section
      className={`shrink-0 rounded-xl border border-[#E5DFD5] bg-white px-3 py-2 shadow-2xs ${
        animateFlip ? 'animate-card-flip' : ''
      }`}
    >
      <p className="truncate text-[12px] font-semibold text-[#57534E]" title={question}>
        {question}
      </p>

      <div className="mt-1.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-display truncate text-base font-extrabold text-[#1C1917]">
              {wasMerged
                ? `${userResult.clusterLabel}`
                : normalizedRawUpper}
            </span>
            {wasMerged && (
              <span className="truncate rounded bg-[#EFEAE2] px-1.5 py-0.5 text-[10px] font-medium text-[#57534E]">
                matched &ldquo;{userResult.rawGuess}&rdquo;
              </span>
            )}
            {userResult.isLateEntry && (
              <span className="rounded bg-[#E7E5E4] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#44403C]">
                Late Entry
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-right">
          <div className="rounded-lg bg-[#FAF8F5] px-2 py-1">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-[#78716C]">
              {isLive ? 'Live Match' : 'Match'}
            </div>
            <div className="font-mono-num text-xs font-bold text-[#1C1917]">
              {userResult.matchPercent.toFixed(1)}%
            </div>
          </div>

          <div className="rounded-lg bg-[#FAF8F5] px-2 py-1">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-[#78716C]">
              {isLive ? 'Prov. Rank' : 'Rank'}
            </div>
            <div className="font-mono-num text-xs font-bold text-[#1C1917]">
              #{userResult.rank}
            </div>
          </div>

          <div className="rounded-lg bg-[#FFEDD5] px-2 py-1">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-[#9A3412]">
              {isLive ? 'Live Score' : 'Score'}
            </div>
            <div className="font-mono-num text-xs font-extrabold text-[#C2410C]">
              {userResult.totalPoints} pts
            </div>
          </div>

          {!isLive && userStats && userStats.currentStreak > 0 && (
            <div
              className="flex items-center gap-0.5 rounded-lg bg-[#FEF3C7] px-1.5 py-1 text-[#B45309]"
              title="Consecutive live days played"
            >
              <Flame className="h-3.5 w-3.5 fill-current" />
              <span className="font-mono-num text-xs font-extrabold">
                {userStats.currentStreak}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
