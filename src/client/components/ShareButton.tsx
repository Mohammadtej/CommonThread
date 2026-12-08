import { Check, MessageSquareQuote } from 'lucide-react';

interface ShareButtonProps {
  sharedComment: boolean;
  sharing: boolean;
  onShare: () => Promise<void>;
}

export function ShareButton({
  sharedComment,
  sharing,
  onShare,
}: ShareButtonProps) {
  return (
    <button
      type="button"
      disabled={sharedComment || sharing}
      onClick={() => void onShare()}
      className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
        sharedComment
          ? 'cursor-default border border-[#D6CFC5] bg-[#EFEAE2] text-[#57534E]'
          : 'bg-[#1C1917] text-white shadow-xs hover:bg-[#292524] active:scale-[0.98] disabled:opacity-60'
      }`}
    >
      {sharedComment ? (
        <>
          <Check className="h-3.5 w-3.5 text-[#2F6F4E]" />
          <span>Spoiler Receipt Posted</span>
        </>
      ) : (
        <>
          <MessageSquareQuote className="h-3.5 w-3.5 text-[#FDBA74]" />
          <span>{sharing ? 'Posting...' : 'Post Spoiler Receipt'}</span>
        </>
      )}
    </button>
  );
}
