import { http, USE_MOCK } from "./client";
import { randomDelay } from "@/mocks";
import { mockOnboardingSteps, persistMockData } from "@/mocks/data";

function withProgress() {
  const steps = mockOnboardingSteps.map((step) => ({ ...step }));
  const done = steps.filter((step) => step.status === "done").length;
  return {
    steps,
    percent_complete: Math.round((done / steps.length) * 100),
    next_step: steps.find((step) => step.status !== "done") ?? null,
  };
}

/** GET /onboarding -> { steps, percent_complete, next_step } */
export async function getOnboarding() {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    return withProgress();
  }
  const { data } = await http.get("/onboarding");
  return data;
}

/** POST /onboarding/steps/{step_id}/complete -> onboarding payload */
export async function completeStep(step_id) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const step = mockOnboardingSteps.find((item) => item.id === step_id);
    if (step) {
      step.status = "done";
      step.required_docs = step.required_docs.map((doc) => ({ ...doc, done: true }));
      persistMockData.onboarding();
    }
    return withProgress();
  }
  const { data } = await http.post(`/onboarding/steps/${step_id}/complete`);
  return data;
}