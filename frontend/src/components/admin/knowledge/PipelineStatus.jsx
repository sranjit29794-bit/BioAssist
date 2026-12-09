import { Fragment } from "react";
import { Check, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  { key: "uploaded", label: "Uploaded" },
  { key: "processing", label: "Processing" },
  { key: "indexed", label: "Indexed" },
];

const SUB_STAGES = [
  { key: "extracting", label: "Extracting" },
  { key: "chunking", label: "Chunking" },
  { key: "embedding", label: "Embedding" },
  { key: "indexing", label: "Indexing" },
];

const ACTIVE_SUB_INDEX = {
  extracting: 0,
  chunking: 1,
  embedding: 2,
  indexing: 3,
  processing: 0,
};

export default function PipelineStatus({ manual }) {
  const status = (manual.status || "uploaded").toLowerCase();
  const failed = status === "failed";
  const inProgress = status in ACTIVE_SUB_INDEX;
  const current = status === "indexed" ? 2 : inProgress || failed ? 1 : 0;
  const activeSubIndex = ACTIVE_SUB_INDEX[status] ?? -1;

  return (
    <div className="min-w-[210px]">
      <div className="flex items-start">
        {STEPS.map((step, index) => {
          const done = status === "indexed" || index < current;
          const active = !done && index === current && !failed;
          const isFailed = failed && index === 1;
          const reached = done || active;

          return (
            <Fragment key={step.key}>
              {index > 0 && (
                <span
                  className={cn("mt-[6px] h-px flex-1", index <= current ? "bg-brand/40" : "bg-slate-200")}
                  aria-hidden="true"
                />
              )}
              <span className="flex w-[58px] shrink-0 flex-col items-center gap-1">
                <span
                  className={cn(
                    "flex size-[13px] items-center justify-center rounded-full border",
                    isFailed
                      ? "border-danger bg-danger"
                      : done
                        ? "border-brand bg-brand"
                        : active
                          ? "border-aqua bg-aqua ring-4 ring-aqua/15"
                          : "border-slate-200 bg-white"
                  )}
                >
                  {isFailed ? (
                    <X className="size-2 text-white" aria-hidden="true" />
                  ) : done ? (
                    <Check className="size-2 text-white" aria-hidden="true" />
                  ) : (
                    <span className={cn("size-1 rounded-full", active ? "bg-white" : "bg-slate-300")} />
                  )}
                </span>
                <span
                  className={cn(
                    "text-[8.5px] font-medium uppercase tracking-[0.06em]",
                    isFailed ? "text-danger" : reached ? "text-ink/60" : "text-ink/30"
                  )}
                >
                  {isFailed ? "Failed" : step.label}
                </span>
              </span>
            </Fragment>
          );
        })}
      </div>

      {inProgress && (
        <div className="mt-1.5">
          <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
            {SUB_STAGES.map((stage, index) => (
              <span key={stage.key} className="flex items-center gap-1">
                <span
                  className={cn(
                    "text-[8.5px] font-medium",
                    index < activeSubIndex
                      ? "text-ink/40"
                      : index === activeSubIndex
                        ? "text-brand"
                        : "text-ink/25"
                  )}
                >
                  {stage.label}
                </span>
                {index < SUB_STAGES.length - 1 && (
                  <ChevronRight className="size-2 text-ink/20" aria-hidden="true" />
                )}
              </span>
            ))}
          </div>
          <div className="shimmer mt-1 h-1 rounded-full" aria-hidden="true" />
        </div>
      )}

      {failed && manual.error && (
        <p className="mt-1 text-[9.5px] leading-snug text-danger">{manual.error}</p>
      )}
    </div>
  );
}
