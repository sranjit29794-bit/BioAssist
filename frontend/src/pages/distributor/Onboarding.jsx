import { useEffect, useState } from "react";
import confetti from "canvas-confetti";
import { ClipboardList } from "lucide-react";
import { Card } from "@/components/kit/Card";
import ErrorState from "@/components/kit/ErrorState";
import toast from "@/components/kit/toast";
import PageHeader from "@/components/layout/PageHeader";
import OnboardingStep from "@/components/distributor/onboarding/OnboardingStep";
import ProgressRing from "@/components/distributor/onboarding/ProgressRing";
import { completeStep, getOnboarding } from "@/api/onboarding";
import { unwrapError } from "@/api/client";

export default function Onboarding() {
  const [data, setData] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [completing, setCompleting] = useState(null);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setError(null);
    getOnboarding()
      .then((result) => {
        if (!active) return;
        setData(result);
        setOpenId(result.next_step?.id ?? null);
      })
      .catch((err) => {
        if (active) setError(err);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const complete = async (stepId) => {
    setCompleting(stepId);
    try {
      const next = await completeStep(stepId);
      setData(next);
      setOpenId(next.next_step?.id ?? null);
      confetti({
        particleCount: 60,
        spread: 70,
        origin: { x: 0.28, y: 0.42 },
        colors: ["#0E7490", "#22D3EE", "#34D399"],
        disableForReducedMotion: true,
      });
      toast.success("Step complete", "Your onboarding progress has been updated.");
    } catch (err) {
      toast.error("Step not saved", unwrapError(err));
    } finally {
      setCompleting(null);
    }
  };

  if (error) {
    return <ErrorState message={unwrapError(error)} onRetry={() => setReloadKey((key) => key + 1)} />;
  }

  if (!data) {
    return (
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="h-[320px] animate-pulse rounded-2xl bg-slate-200/40 lg:col-span-4" />
        <div className="h-[420px] animate-pulse rounded-2xl bg-slate-200/40 lg:col-span-8" />
      </div>
    );
  }

  const doneCount = data.steps.filter((step) => step.status === "done").length;
  const inProgress = data.steps.filter((step) => step.status === "in_progress").length;

  return (
    <>
      <PageHeader
        eyebrow="Account readiness"
        title="Onboarding"
        icon={ClipboardList}
        description="Five steps stand between a new distributor and placing orders. Each one lists exactly which documents must be in place."
      />

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <div className="flex flex-col items-center px-5 py-6 text-center">
            <ProgressRing value={data.percent_complete} />
            <p className="mt-4 font-heading text-[15px] font-semibold text-ink">Account readiness</p>
            <p className="mt-1 max-w-[240px] text-[12px] leading-relaxed text-ink/50">
              {doneCount} of {data.steps.length} steps complete.
              {data.next_step ? ` Next up: ${data.next_step.label.toLowerCase()}.` : " Your account is approved."}
            </p>

            <dl className="mt-5 w-full space-y-2 border-t border-slate-100 pt-4 text-left">
              {[
                { label: "Completed", value: doneCount },
                { label: "In progress", value: inProgress },
                { label: "Not started", value: data.steps.length - doneCount - inProgress },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between">
                  <dt className="text-[11.5px] text-ink/45">{item.label}</dt>
                  <dd className="font-mono text-[12px] font-medium tabular text-ink/75">{item.value}</dd>
                </div>
              ))}
            </dl>

            <p className="mt-4 rounded-xl bg-brand/5 px-3 py-2 text-[11px] leading-relaxed text-brand">
              Approval unlocks ordering and installation requests.
            </p>
          </div>
        </Card>

        <div className="lg:col-span-8">
          <ol className="space-y-3">
            {data.steps.map((step, index) => (
              <OnboardingStep
                key={step.id}
                step={step}
                index={index}
                open={openId === step.id}
                onToggle={() => setOpenId((current) => (current === step.id ? null : step.id))}
                onComplete={complete}
                completing={completing === step.id}
              />
            ))}
          </ol>
        </div>
      </div>
    </>
  );
}