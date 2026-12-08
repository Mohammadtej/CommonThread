import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';

interface GuessFormProps {
  isLateEntry: boolean;
  submitting: boolean;
  error: string | null;
  onClearError: () => void;
  onSubmit: (guess: string) => Promise<boolean>;
}

export function GuessForm({
  isLateEntry,
  submitting,
  error,
  onClearError,
  onSubmit,
}: GuessFormProps) {
  const [value, setValue] = useState('');

  const trimmed = value.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  const tooManyWords = wordCount > 3;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!trimmed || submitting || tooManyWords) return;
    await onSubmit(trimmed);
  };

  return (
    <form onSubmit={handleSubmit} className="w-full shrink-0">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            value={value}
            maxLength={25}
            disabled={submitting}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) onClearError();
            }}
            placeholder="Type 1 word (e.g. coffee)..."
            aria-label="Your 1-word guess"
            className="h-10 w-full rounded-xl border border-[#D6CFC5] bg-white pr-12 pl-3 text-sm font-medium text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#C2410C] focus:outline-none focus:ring-2 focus:ring-[#C2410C]/20 disabled:opacity-60"
          />
          <span
            className={`font-mono-num pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-medium ${
              value.length >= 22 ? 'text-[#C2410C]' : 'text-[#A8A29E]'
            }`}
          >
            {value.length}/25
          </span>
        </div>

        <button
          type="submit"
          disabled={!trimmed || submitting || tooManyWords}
          className="flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#C2410C] px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#9A3412] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Lock className="h-3.5 w-3.5" />
          <span>
            {submitting
              ? 'Locking...'
              : isLateEntry
              ? 'Lock In Late Guess'
              : 'Lock In Guess'}
          </span>
        </button>
      </div>

      <div className="mt-1 flex min-h-[18px] items-center justify-between px-0.5 text-[11px]">
        {error ? (
          <span role="alert" className="font-semibold text-[#B91C1C]">
            {error}
          </span>
        ) : tooManyWords ? (
          <span role="alert" className="font-semibold text-[#B91C1C]">
            Keep it to 1–3 words max.
          </span>
        ) : (
          <span className="text-[#78716C]">
            {isLateEntry
              ? 'Round closed — play for Top-5 bonus points'
              : 'Synonyms auto-merge into the same crowd thread'}
          </span>
        )}
      </div>
    </form>
  );
}
