import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Stepper({ steps = [], current = 0, className }) {
  return (
    <ol className={cn("flex w-full flex-col gap-3 sm:flex-row sm:items-start sm:gap-0", className)}>
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={step.label} className="flex flex-1 items-start gap-3 sm:flex-col sm:items-center sm:text-center">
            <div className="flex items-center gap-3 sm:w-full sm:justify-center">
              <span
                className={cn(
                  "relative flex size-8 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-semibold transition-colors",
                  done && "border-transparent bg-signature-primary text-white",
                  active && "border-aqua bg-white text-brand ring-4 ring-aqua/15",
                  !done && !active && "border-slate-200 bg-white text-ink/35"
                )}
              >
                {done ? <Check className="size-3.5" aria-hidden="true" /> : index + 1}
              </span>
              {index < steps.length - 1 && (
                <span
                  className={cn(
                    "hidden h-px flex-1 sm:block",
                    done ? "bg-gradient-to-r from-brand to-aqua" : "bg-slate-200"
                  )}
                />
              )}
            </div>
            <div className="sm:mt-2.5 sm:px-2">
              <p
                className={cn(
                  "text-[12.5px] font-medium",
                  active ? "text-ink" : done ? "text-ink/70" : "text-ink/40"
                )}
              >
                {step.label}
              </p>
              {step.description && (
                <p className="mt-0.5 text-[11px] leading-relaxed text-ink/40">{step.description}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}