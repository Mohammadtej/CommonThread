import type { LeaderboardEntry } from '../../shared/api';

interface FinalBoardProps {
  entries: LeaderboardEntry[];
}

export function FinalBoard({ entries }: FinalBoardProps) {
  const maxPercent = Math.max(10, ...entries.map((e) => e.percent));

  return (
    <div className="flex flex-col gap-1.5">
      {entries.map((entry, idx) => {
        const barWidth = Math.max(4, Math.min(100, (entry.percent / maxPercent) * 100));
        const isLeader = entry.rank === 1;

        return (
          <div
            key={entry.clusterId}
            className={`relative flex h-[38px] items-center justify-between overflow-hidden rounded-xl border px-2.5 ${
              entry.isUserGuess
                ? 'border-[#C2410C] bg-[#FFF7ED]'
                : 'border-[#E5DFD5] bg-white'
            }`}
          >
            <div
              className={`animate-bar-fill pointer-events-none absolute inset-y-0 left-0 ${
                entry.isUserGuess
                  ? 'bg-[#FDBA74]/35'
                  : isLeader
                  ? 'bg-[#EFEAE2]/90'
                  : 'bg-[#F5F2EC]'
              }`}
              style={{
                width: `${barWidth}%`,
                animationDelay: `${idx * 65}ms`,
              }}
            />

            <div className="relative z-10 flex min-w-0 items-center gap-2">
              <span
                className={`font-mono-num flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold ${
                  isLeader
                    ? 'bg-[#1C1917] text-white'
                    : entry.isUserGuess
                    ? 'bg-[#C2410C] text-white'
                    : 'bg-[#E5DFD5] text-[#44403C]'
                }`}
              >
                #{entry.rank}
              </span>
              <span className="font-display truncate text-xs font-extrabold text-[#1C1917]">
                {entry.label}
              </span>
              {entry.variants.length > 0 && (
                <span className="truncate text-[10px] text-[#78716C]">
                  · includes: {entry.variants.join(', ')}
                </span>
              )}
              {entry.isUserGuess && (
                <span className="shrink-0 rounded bg-[#C2410C] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                  You
                </span>
              )}
            </div>

            <div className="relative z-10 flex shrink-0 items-center gap-2">
              <span className="font-mono-num hidden text-[10px] font-medium text-[#78716C] sm:inline">
                {entry.votes} {entry.votes === 1 ? 'vote' : 'votes'}
              </span>
              <span className="font-mono-num text-xs font-extrabold text-[#1C1917]">
                {entry.percent.toFixed(1)}%
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
