import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, UploadCloud } from "lucide-react";
import Badge from "@/components/kit/Badge";
import Button from "@/components/kit/Button";
import { cn } from "@/lib/utils";

const STATUS = {
  done: { label: "Done", tone: "success" },
  in_progress: { label: "In progress", tone: "info" },
  not_started: { label: "Not started", tone: "neutral" },
};

const DOC_STATE = {
  verified: { label: "Verified", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  missing: { label: "Missing", tone: "neutral" },
};

export default function OnboardingStep({ step, index, open, onToggle, onComplete, completing }) {
  const navigate = useNavigate();
  const done = step.status === "done";
  const status = STATUS[step.status] || STATUS.not_started;
  const docs = step.required_docs || [];
  const hasDocs = docs.length > 0;
  const verifiedCount = docs.filter((doc) => doc.state === "verified" || doc.done).length;
  const isAutoApproval = Boolean(step.auto_completes) || step.label?.toLowerCase() === "approval";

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
            {hasDocs
              ? `${verifiedCount} of ${docs.length} documents verified`
              : isAutoApproval
                ? "Completes automatically once all steps finish"
                : "Self-paced module sign-off"}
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

              {hasDocs && (
                <>
                  <p className="mt-3 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/40">
                    Required documents
                  </p>
                  <ul className="mt-2 space-y-2">
                    {docs.map((doc) => {
                      const docType = doc.doc_type || doc.label;
                      const docStateKey = doc.state || (doc.done ? "verified" : "missing");
                      const docBadge = DOC_STATE[docStateKey] || DOC_STATE.missing;

                      return (
                        <li
                          key={docType}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50/50 px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={cn(
                                "flex size-4 shrink-0 items-center justify-center rounded border",
                                docStateKey === "verified"
                                  ? "border-brand bg-brand text-white"
                                  : "border-slate-300 bg-white"
                              )}
                            >
                              {docStateKey === "verified" && <Check className="size-3" aria-hidden="true" />}
                            </span>
                            <span className="text-[12.5px] font-medium text-ink/80">{docType}</span>
                            <Badge tone={docBadge.tone} dot>
                              {docBadge.label}
                            </Badge>
                          </div>

                          <Button
                            variant={docStateKey === "verified" ? "ghost" : "secondary"}
                            size="sm"
                            onClick={() =>
                              navigate({
                                to: "/app/documents",
                                search: { type: docType },
                              })
                            }
                          >
                            <UploadCloud className="size-3.5" aria-hidden="true" />
                            {docStateKey === "verified" ? "Re-upload" : "Upload"}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}

              {done ? (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11.5px] font-medium text-emerald-700">
                  <Check className="size-3.5" aria-hidden="true" />
                  Step completed
                </p>
              ) : hasDocs ? (
                <p className="mt-3 text-[11.5px] font-medium text-brand">
                  Completes automatically when your documents are verified
                </p>
              ) : isAutoApproval ? (
                <p className="mt-3 text-[11.5px] font-medium text-brand">
                  Completes automatically once Company details, KYC documents, Agreement, and Training are done.
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button size="sm" onClick={() => onComplete(step.id)} loading={completing}>
                    Mark complete
                  </Button>
                  <span className="text-[11px] text-ink/40">
                    Confirm once both product modules and assessment are finished.
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}
