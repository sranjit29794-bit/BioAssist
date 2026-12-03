import { motion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import ProgressBar from "@/components/kit/ProgressBar";
import { cn } from "@/lib/utils";

const STEPS = ["Uploading", "Reading text (OCR)", "Extracting fields", "Validating"];
const WIDTHS = [92, 74, 84, 58, 88, 66, 78, 62];

export default function AnalysisPanel({ stage, progress, activeStep, file }) {
  return (
    <div className="p-5">
      <div className="relative h-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink/30">
            {file?.name || "document.pdf"}
          </span>
          <span className="font-mono text-[9.5px] text-ink/25">preview</span>
        </div>
        <div className="mt-3 space-y-2">
          {WIDTHS.map((width, index) => (
            <div
              key={index}
              className="h-2 rounded bg-slate-100"
              style={{ width: `${width}%` }}
            />
          ))}
        </div>

        {stage === "analysing" && (
          <motion.div
            className="pointer-events-none absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-aqua/30 to-transparent"
            animate={{ top: ["-20%", "95%", "-20%"] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          >
            <div className="absolute inset-x-0 top-1/2 h-px bg-aqua/70" />
          </motion.div>
        )}
      </div>

      {stage === "uploading" && (
        <div className="mt-4">
          <ProgressBar value={progress} label="Uploading" showValue size="sm" />
        </div>
      )}

      <ol className="mt-4 space-y-2">
        {STEPS.map((label, index) => {
          const complete = activeStep > index;
          const active = activeStep === index;
          return (
            <li key={label} className="flex items-center gap-2.5">
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full",
                  complete
                    ? "bg-signature-primary text-white"
                    : active
                      ? "border border-aqua bg-white text-brand"
                      : "border border-slate-200 bg-white text-ink/25"
                )}
              >
                {complete ? (
                  <Check className="size-3" aria-hidden="true" />
                ) : active ? (
                  <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                ) : (
                  <span className="size-1.5 rounded-full bg-current" />
                )}
              </span>
              <span
                className={cn(
                  "text-[12px]",
                  complete ? "text-ink/55" : active ? "font-medium text-ink" : "text-ink/35"
                )}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}