import { FileText, X } from "lucide-react";
import { cn } from "@/lib/utils";

export default function SourcesPanel({ sources = [], highlightId, onClose, className }) {
  return (
    <aside className={cn("flex flex-col border-slate-200 bg-white", className)}>
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div>
          <p className="font-heading text-[13px] font-semibold text-ink">Sources</p>
          <p className="text-[10.5px] text-ink/40">
            {sources.length} citation{sources.length === 1 ? "" : "s"} for this answer
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sources"
          className="flex size-7 items-center justify-center rounded-lg text-ink/40 transition-colors hover:bg-slate-100 hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {sources.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-[11.5px] leading-relaxed text-ink/35">
            Ask a question to see the document passages behind the answer.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {sources.map((source) => {
              const active = source.id === highlightId;
              return (
                <li
                  key={source.id}
                  className={cn(
                    "rounded-xl border p-3 transition-all",
                    active
                      ? "border-aqua/60 bg-brand/5 ring-2 ring-aqua/25"
                      : "border-slate-200/80 bg-white"
                  )}
                >
                  <div className="flex items-start gap-2">
                    <FileText className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium leading-snug text-ink/85">{source.doc_title}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-ink/40">
                        <span className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5">
                          {source.version}
                        </span>
                        <span>{source.doc_type}</span>
                        <span>· p.{source.page}</span>
                        {source.section_heading && <span>· {source.section_heading}</span>}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 border-l-2 border-brand/25 pl-2 text-[11.5px] leading-relaxed text-ink/60">
                    {source.snippet}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}