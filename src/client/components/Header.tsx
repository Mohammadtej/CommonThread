import { Users } from 'lucide-react';
import type { PostStatus } from '../../shared/api';

interface HeaderProps {
  dayNumber: number;
  postStatus: PostStatus;
  totalPlayers: number;
  timeLeftLabel: string;
}

export function Header({
  dayNumber,
  postStatus,
  totalPlayers,
  timeLeftLabel,
}: HeaderProps) {
  const isLive = postStatus === 'active';

  return (
    <header className="shrink-0">
      <div className="flex h-[38px] items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#C2410C] text-white shadow-xs"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M4 8c4 0 4 8 8 8s4-8 8-8" strokeLinecap="round" />
              <path d="M4 16c4 0 4-8 8-8s4 8 8 8" strokeLinecap="round" opacity="0.65" />
            </svg>
          </div>
          <div className="flex items-baseline gap-1.5 truncate">
            <span className="font-display text-[15px] font-extrabold tracking-tight text-[#1C1917]">
              CommonThread
            </span>
            <span className="font-mono-num rounded bg-[#EFEAE2] px-1.5 py-0.5 text-[11px] font-semibold text-[#57534E]">
              Day #{dayNumber}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isLive ? (
            <span className="flex items-center gap-1 rounded-full border border-[#FDBA74] bg-[#FFEDD5] px-2 py-0.5 text-[10px] font-bold text-[#9A3412]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#EA580C]" />
              <span>LIVE</span>
              <span className="font-mono-num hidden sm:inline text-[#C2410C]">· {timeLeftLabel}</span>
            </span>
          ) : (
            <span className="rounded-full border border-[#D6D3D1] bg-[#E7E5E4] px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#44403C]">
              SETTLED
            </span>
          )}

          <span className="font-mono-num flex items-center gap-1 rounded-full border border-[#E5DFD5] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#44403C]">
            <Users className="h-3 w-3 text-[#C2410C]" />
            <span>{totalPlayers}</span>
            <span className="hidden xs:inline text-[#78716C]">players</span>
          </span>
        </div>
      </div>
      <div className="ct-thread-line mt-1 opacity-75" />
    </header>
  );
}
