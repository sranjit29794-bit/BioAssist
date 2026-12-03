import { Bot, Copy, RotateCcw, ThumbsDown, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";
import AbstainedCard from "./AbstainedCard";
import SourceChip from "./SourceChip";
import TypingDots from "./TypingDots";

function Action({ label, active, tone, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "flex size-7 items-center justify-center rounded-lg text-ink/35 transition-colors hover:bg-slate-100 hover:text-ink",
        active && (tone === "down" ? "bg-red-50 text-danger" : "bg-brand/10 text-brand")
      )}
    >
      {children}
    </button>
  );
}

export default function AssistantMessage({ message, onSourceClick, onFeedback, onCopy, onRegenerate }) {
  const { id, status, abstained, content, sources = [], revealed = 0, feedback, question } = message;
  const streaming = status === "streaming";
  const words = content ? content.trim().split(/\s+/) : [];
  const visible = streaming ? words.slice(0, revealed).join(" ") : content;

  return (
    <div className="flex gap-2.5">
      <span
        className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-signature text-ink shadow-sm"
        aria-hidden="true"
      >
        <Bot className="size-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="glass rounded-2xl rounded-tl-sm border border-white/70 px-4 py-3 shadow-glass">
          {status === "thinking" ? (
            <TypingDots />
          ) : abstained ? (
            <AbstainedCard question={question} />
          ) : (
            <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-ink/80">
              {visible}
              {streaming && (
                <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-brand align-middle" />
              )}
            </p>
          )}
        </div>

        {status === "done" && sources.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {sources.map((source) => (
              <SourceChip key={source.id} source={source} onClick={() => onSourceClick(message, source)} />
            ))}
          </div>
        )}

        {status === "done" && (
          <div className="mt-1 flex items-center gap-0.5">
            <Action label="Helpful answer" active={feedback === "up"} onClick={() => onFeedback(id, "up")}>
              <ThumbsUp className="size-3.5" aria-hidden="true" />
            </Action>
            <Action label="Not helpful" tone="down" active={feedback === "down"} onClick={() => onFeedback(id, "down")}>
              <ThumbsDown className="size-3.5" aria-hidden="true" />
            </Action>
            <Action label="Copy answer" onClick={() => onCopy(message)}>
              <Copy className="size-3.5" aria-hidden="true" />
            </Action>
            <Action label="Regenerate answer" onClick={() => onRegenerate(id)}>
              <RotateCcw className="size-3.5" aria-hidden="true" />
            </Action>
          </div>
        )}
      </div>
    </div>
  );
}