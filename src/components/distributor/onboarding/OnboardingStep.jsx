import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import Badge from "@/components/kit/Badge";
import Button from "@/components/kit/Button";
import { cn } from "@/lib/utils";

const STATUS = {
  done: { label: "Done", tone: "success" },
  in_progress: { label: "In progress", tone: "info" },
  not_started: { label: "Not started", tone: "neutral" },
};

export default function OnboardingStep({ step, index, open, onToggle, onComplete, completing }) {
  const [checked, setChecked] = useState(() =>
    Object.fromEntries(step.required_docs.map((doc) => [doc.label, doc.done]))
  );
  const done = step.status === "done";
  const status = STATUS[step.status] || STATUS.not_started;
  const ready = step.required_docs.every((doc) => checked[doc.label]);
  const readyCount = step.required_docs.filter((doc) => checked[doc.label]).length;

  return (
    <li className="relative rounded-2xl border border-slate-200/70 bg-white shadow-card">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-4 text-left"
      >
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full font-mono text-[11px]",
            done
              ? "bg-signature-primary text-white"
              : step.status === "in_progress"
                ? "border border-aqua bg-white text-brand ring-4 ring-aqua/15"
                : "border border-slate-200 bg-white text-ink/35"
          )}
        >
          {done ? <Check className="size-4" aria-hidden="true" /> : index + 1}
        </span>

        <div className="min-w-0 flex-1">
          <p className={cn("font-heading text-[13.5px] font-semibold", done ? "text-ink/70" : "text-ink")}>
            {step.label}
          </p>
          <p className="mt-0.5 text-[11px] text-ink/40">
            {readyCount} of {step.required_docs.length} documents ready
          </p>
        </div>

        <Badge tone={status.tone} dot>
          {status.label}
        </Badge>
        <ChevronDown
          className={cn("size-4 shrink-0 text-ink/30 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-slate-100 px-4 pb-4 pt-3">
              <p className="text-[12px] leading-relaxed text-ink/55">{step.description}</p>

              <p className="mt-3 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/40">
                Required documents
              </p>
              <ul className="mt-1.5 space-y-1.5">
                {step.required_docs.map((doc) => {
                  const isChecked = Boolean(checked[doc.label]);
                  return (
                    <li key={doc.label}>
                      <button
                        type="button"
                        disabled={done}
                        onClick={() => setChecked((prev) => ({ ...prev, [doc.label]: !prev[doc.label] }))}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-slate-50 disabled:cursor-default"
                      >
                        <span
                          className={cn(
                            "flex size-4 shrink-0 items-center justify-center rounded border",
                            isChecked ? "border-brand bg-brand text-white" : "border-slate-300 bg-white"
                          )}
                        >
                          {isChecked && <Check className="size-3" aria-hidden="true" />}
                        </span>
                        <span className={cn("text-[12px]", isChecked ? "text-ink/75" : "text-ink/45")}>
                          {doc.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {done ? (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11.5px] font-medium text-emerald-700">
                  <Check className="size-3.5" aria-hidden="true" />
                  Step completed
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button size="sm" onClick={() => onComplete(step.id)} loading={completing} disabled={!ready}>
                    Mark complete
                  </Button>
                  {!ready && (
                    <span className="text-[11px] text-ink/40">Confirm every document to finish this step.</span>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}