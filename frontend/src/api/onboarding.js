import { http, USE_MOCK } from "./client";
import { randomDelay } from "@/mocks";
import { mockOnboardingSteps, persistMockData } from "@/mocks/data";

function withProgress() {
  const steps = mockOnboardingSteps.map((step) => ({
    ...step,
    auto_completes: Boolean(step.required_docs?.length) || step.label.toLowerCase() === "approval",
  }));
  const done = steps.filter((step) => step.status === "done").length;
  return {
    steps,
    percent_complete: Math.round((done / steps.length) * 100),
    progress_percent: Math.round((done / steps.length) * 100),
    next_step: steps.find((step) => step.status !== "done") ?? null,
  };
}

/** GET /onboarding -> { steps, percent_complete, progress_percent, next_step } */
export async function getOnboarding() {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    return withProgress();
  }
  const { data } = await http.get("/onboarding");
  return data;
}

/** PUT /onboarding/steps/{step_id} -> onboarding payload (manual steps like Training only) */
export async function completeStep(step_id) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const step = mockOnboardingSteps.find((item) => item.id === step_id);
    if (step) {
      if (step.required_docs?.length || step.label.toLowerCase() === "approval") {
        throw new Error("This step completes automatically when your documents are verified");
      }
      step.status = "done";
      const approval = mockOnboardingSteps.find((item) => item.label.toLowerCase() === "approval");
      if (approval) {
        const othersDone = mockOnboardingSteps
          .filter((item) => item.id !== approval.id)
          .every((item) => item.status === "done");
        approval.status = othersDone ? "done" : approval.status;
      }
      persistMockData.onboarding();
    }
    return withProgress();
  }
  const { data } = await http.put(`/onboarding/steps/${step_id}`, { status: "done" });
  return data;
}
