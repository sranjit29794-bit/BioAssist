import { FileText, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ChatMessage({ role = "assistant", content, sources = [], timestamp, pending = false }) {
  const isUser = role === "user";

  return (
    <div className={cn("flex w-full gap-2.5", isUser ? "flex-row-reverse" : "flex-row")}>
      <span
        className={cn(
          "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg",
          isUser ? "bg-ink text-white/80" : "bg-signature text-ink"
        )}
        aria-hidden="true"
      >
        {isUser ? (
          <span className="font-mono text-[10px] font-semibold">You</span>
        ) : (
          <Sparkles className="size-3.5" />
        )}
      </span>

      <div className={cn("max-w-[85%] sm:max-w-[75%]", isUser && "flex flex-col items-end")}>
        <div
          className={cn(
            "rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed",
            isUser
              ? "rounded-br-sm bg-ink text-white/90"
              : "rounded-bl-sm border border-slate-200/80 bg-white text-ink/80 shadow-sm"
          )}
        >
          {pending ? (
            <span className="flex items-center gap-1.5 py-1">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="size-1.5 animate-pulse rounded-full bg-brand/60"
                  style={{ animationDelay: `${dot * 150}ms` }}
                />
              ))}
            </span>
          ) : (
            <p className="whitespace-pre-wrap">{content}</p>
          )}
        </div>

        {sources.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {sources.map((source, index) => (
              <span
                key={`${source.label}-${index}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand/5 px-2 py-0.5 font-mono text-[10px] text-brand"
              >
                <FileText className="size-3" aria-hidden="true" />
                {source.label}
                {source.page ? ` · p. ${source.page}` : ""}
              </span>
            ))}
          </div>
        )}

        {timestamp && <p className="mt-1 font-mono text-[10px] text-ink/30">{timestamp}</p>}
      </div>
    </div>
  );
}