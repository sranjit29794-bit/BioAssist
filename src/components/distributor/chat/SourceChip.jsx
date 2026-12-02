import { FileText } from "lucide-react";

export default function SourceChip({ source, onClick }) {
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        onClick={onClick}
        className="inline-flex max-w-[260px] items-center gap-1.5 rounded-full border border-brand/20 bg-brand/5 px-2.5 py-1 font-mono text-[10.5px] text-brand transition-colors hover:border-brand/40 hover:bg-brand/10"
      >
        <FileText className="size-3 shrink-0" aria-hidden="true" />
        <span className="truncate">
          {source.doc_title} · p.{source.page}
        </span>
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-0 z-30 mb-2 hidden w-72 rounded-xl bg-ink px-3 py-2 text-[11px] font-normal leading-relaxed text-white/85 shadow-lg group-hover:block group-focus-within:block"
      >
        {source.snippet}
      </span>
    </span>
  );
}