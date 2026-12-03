import { http, USE_MOCK } from "./client";
import { randomDelay } from "@/mocks";
import { mockDocuments, mockOnboardingSteps, mockTickets } from "@/mocks/data";

const SPARKS = {
  open_tickets: [5, 4, 4, 3, 5, 3, 2],
  onboarding: [10, 20, 20, 40, 40, 60, 60],
  documents_pending: [3, 2, 4, 2, 3, 2, 1],
  questions_asked: [6, 9, 8, 14, 18, 24, 34],
};

/** GET /distributor/overview -> headline counters, recent tickets and next onboarding step */
export async function getDistributorOverview() {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const openTickets = mockTickets.filter((ticket) => ticket.status !== "resolved");
    const done = mockOnboardingSteps.filter((step) => step.status === "done").length;
    return {
      open_tickets: openTickets.length,
      onboarding_percent: Math.round((done / mockOnboardingSteps.length) * 100),
      documents_pending: mockDocuments.filter((doc) => doc.status !== "complete").length,
      questions_asked: 34,
      sparks: SPARKS,
      recent_tickets: mockTickets.slice(0, 4),
      steps: mockOnboardingSteps.map((step) => ({ id: step.id, label: step.label, status: step.status })),
      next_step: mockOnboardingSteps.find((step) => step.status !== "done") ?? null,
    };
  }
  const { data } = await http.get("/distributor/overview");
  return data;
}