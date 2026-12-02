import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { Card } from "@/components/kit/Card";
import ProgressBar from "@/components/kit/ProgressBar";
import { cn } from "@/lib/utils";

export default function OnboardingMini({ percent = 0, steps = [], nextStep }) {
  return (
    <Card className="flex flex-col lg:col-span-4">
      <div className="px-5 pb-3 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">Onboarding</h2>
            <p className="mt-0.5 text-[12px] text-ink/45">
              {steps.filter((step) => step.status === "done").length} of {steps.length} steps complete
            </p>
          </div>
          <span className="font-mono text-[26px] font-semibold leading-none tabular text-ink">
            {percent}
            <span className="text-[14px] text-ink/35">%</span>
          </span>
        </div>
        <ProgressBar value={percent} className="mt-3" />
      </div>

      <ol className="flex-1 space-y-2.5 px-5 py-3">
        {steps.map((step, index) => {
          const done = step.status === "done";
          const current = !done && step.status !== "not_started";
          return (
            <li key={step.id} className="flex items-center gap-2.5">
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-[9px]",
                  done
                    ? "bg-signature-primary text-white"
                    : current
                      ? "border border-aqua bg-white text-brand ring-4 ring-aqua/15"
                      : "border border-slate-200 bg-white text-ink/30"
                )}
              >
                {done ? <Check className="size-3" aria-hidden="true" /> : index + 1}
              </span>
              <span className={cn("truncate text-[12px]", current ? "font-medium text-ink" : "text-ink/55")}>
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="border-t border-slate-100 px-5 py-3">
        <p className="text-[11px] leading-relaxed text-ink/40">
          {nextStep ? `Next: ${nextStep.label.toLowerCase()}` : "All steps complete — your account is approved."}
        </p>
        <Link
          to="/app/onboarding"
          className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-brand hover:underline"
        >
          {nextStep ? "Resume onboarding" : "Review onboarding"}
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>
    </Card>
  );
}