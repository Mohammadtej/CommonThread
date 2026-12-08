import { Lock } from 'lucide-react';
import type { LeaderboardEntry } from '../../shared/api';

interface PartialBoardProps {
  entries: LeaderboardEntry[];
  timeLeftLabel: string;
}

export function PartialBoard({ entries, timeLeftLabel }: PartialBoardProps) {
  const maxPercent = Math.max(10, ...entries.map((e) => e.percent));

  return (
    <div className="flex flex-col gap-1.5">
      {entries.map((entry, idx) => {
        const barWidth = Math.max(4, Math.min(100, (entry.percent / maxPercent) * 100));

        if (entry.masked) {
          return (
            <div
              key={`masked-${entry.rank}`}
              className="relative flex h-[38px] items-center justify-between overflow-hidden rounded-xl border border-[#E5DFD5] bg-[#EFEAE2]/75 px-2.5 backdrop-blur-xs"
            >
              <div className="flex items-center gap-2">
                <span className="font-mono-num flex h-5 w-5 items-center justify-center rounded-md bg-[#D6CFC5] text-[11px] font-bold text-[#57534E]">
                  #{entry.rank}
                </span>
                <span className="font-mono-num select-none text-xs font-bold tracking-widest text-[#78716C]">
                  ???
                </span>
                <span className="flex items-center gap-1 rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-medium text-[#78716C]">
                  <Lock className="h-2.5 w-2.5" />
                  <span>Unlocks in {timeLeftLabel}</span>
                </span>
              </div>
              <span className="font-mono-num text-xs font-bold text-[#57534E]">
                {entry.percent.toFixed(0)}%
              </span>
            </div>
          );
        }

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
                  ? 'bg-[#EFEAE2]/85'
                  : 'bg-[#F5F2EC]'
              }`}
              style={{
                width: `${barWidth}%`,
                animationDelay: `${idx * 60}ms`,
              }}
            />

            <div className="relative z-10 flex min-w-0 items-center gap-2">
              <span
                className={`font-mono-num flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold ${
                  isLeader
                    ? 'bg-[#1C1917] text-white'
                    : 'bg-[#C2410C] text-white'
                }`}
              >
                #{entry.rank}
              </span>
              <span className="font-display truncate text-xs font-extrabold text-[#1C1917]">
                {entry.label}
              </span>
              {entry.variants.length > 0 && (
                <span className="hidden truncate text-[10px] text-[#78716C] sm:inline">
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
