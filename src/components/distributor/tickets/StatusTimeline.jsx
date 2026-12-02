import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const STAGES = [
  { key: "open", label: "Open" },
  { key: "in_progress", label: "In progress" },
  { key: "resolved", label: "Resolved" },
];

export default function StatusTimeline({ ticket }) {
  const currentIndex = Math.max(0, STAGES.findIndex((stage) => stage.key === ticket.status));

  return (
    <ol>
      {STAGES.map((stage, index) => {
        const reached = index <= currentIndex;
        const entry = (ticket.timeline || []).find((item) => item.status === stage.key);
        return (
          <li key={stage.key} className="relative flex gap-3 pb-5 last:pb-0">
            {index < STAGES.length - 1 && (
              <span className="absolute left-[11px] top-7 h-[calc(100%-16px)] w-px bg-slate-200">
                <motion.span
                  className="block w-full origin-top bg-signature"
                  style={{ height: "100%" }}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: index < currentIndex ? 1 : 0 }}
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                />
              </span>
            )}

            <span
              className={cn(
                "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full",
                reached
                  ? "bg-signature-primary text-white"
                  : "border border-slate-200 bg-white text-ink/30"
              )}
            >
              {reached ? (
                <Check className="size-3.5" aria-hidden="true" />
              ) : (
                <span className="size-1.5 rounded-full bg-current" />
              )}
            </span>

            <div className="min-w-0 pb-0.5">
              <p className={cn("text-[12.5px] font-medium", reached ? "text-ink" : "text-ink/40")}>
                {stage.label}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-ink/35">
                {entry ? formatDateTime(entry.at) : "Pending"}
              </p>
              {entry?.note && <p className="mt-1 text-[11px] leading-relaxed text-ink/45">{entry.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}