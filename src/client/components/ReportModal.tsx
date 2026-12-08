import { useState, type FormEvent } from 'react';
import { Flag, X } from 'lucide-react';
import type { LeaderboardEntry } from '../../shared/api';

interface ReportModalProps {
  entries: LeaderboardEntry[];
  onClose: () => void;
  onSubmit: (clusterId: string, reason: string) => Promise<{ ok: boolean; message: string }>;
}

const REPORT_REASONS = [
  'Profanity or slur',
  'Harassment or hate speech',
  'Spam or gibberish',
];

export function ReportModal({ entries, onClose, onSubmit }: ReportModalProps) {
  const reportable = entries.filter((e) => !e.masked);
  const [selectedCluster, setSelectedCluster] = useState(
    reportable[0]?.clusterId ?? ''
  );
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCluster || submitting) return;
    setSubmitting(true);
    const res = await onSubmit(selectedCluster, reason);
    setStatusMsg(res.message);
    setSubmitting(false);
    if (res.ok) {
      window.setTimeout(onClose, 750);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Report inappropriate word"
    >
      <div className="w-full max-w-sm rounded-2xl border border-[#E5DFD5] bg-[#FAF8F5] p-3.5 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1C1917]">
            <Flag className="h-3.5 w-3.5 text-[#C2410C]" />
            <span>Flag Board Entry</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="cursor-pointer rounded-lg p-1 text-[#78716C] hover:bg-[#EFEAE2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-2.5 flex flex-col gap-2">
          {reportable.length === 0 ? (
            <p className="text-xs text-[#57534E]">
              No revealed words are available to flag yet.
            </p>
          ) : (
            <>
              <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#57534E]">
                <span>Word on board</span>
                <select
                  value={selectedCluster}
                  onChange={(e) => setSelectedCluster(e.target.value)}
                  className="h-8 rounded-lg border border-[#D6CFC5] bg-white px-2 text-xs font-semibold text-[#1C1917]"
                >
                  {reportable.map((entry) => (
                    <option key={entry.clusterId} value={entry.clusterId}>
                      #{entry.rank} — {entry.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#57534E]">
                <span>Reason</span>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="h-8 rounded-lg border border-[#D6CFC5] bg-white px-2 text-xs font-semibold text-[#1C1917]"
                >
                  {REPORT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          {statusMsg && (
            <p className="text-[11px] font-semibold text-[#2F6F4E]">{statusMsg}</p>
          )}

          <div className="mt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 cursor-pointer rounded-lg border border-[#D6CFC5] bg-white px-3 text-xs font-semibold text-[#57534E]"
            >
              Cancel
            </button>
            {reportable.length > 0 && (
              <button
                type="submit"
                disabled={submitting}
                className="h-8 cursor-pointer rounded-lg bg-[#C2410C] px-3 text-xs font-bold text-white disabled:opacity-50"
              >
                {submitting ? 'Sending...' : 'Submit Report'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
