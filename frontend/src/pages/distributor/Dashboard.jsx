import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { FileCheck2, FileClock, MessageSquareText, Ticket } from "lucide-react";
import ErrorState from "@/components/kit/ErrorState";
import StatCard from "@/components/kit/StatCard";
import HeroCard from "@/components/distributor/dashboard/HeroCard";
import OnboardingMini from "@/components/distributor/dashboard/OnboardingMini";
import QuickActions from "@/components/distributor/dashboard/QuickActions";
import RecentTickets from "@/components/distributor/dashboard/RecentTickets";
import { useAuth } from "@/context/AuthContext";
import { getDistributorOverview } from "@/api/dashboard";
import { unwrapError } from "@/api/client";
import { greeting } from "@/lib/format";

export default function DistributorDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const firstName = user?.name?.split(" ")[0] || "there";
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    setError(null);
    setOverview(null);
    getDistributorOverview()
      .then(setOverview)
      .catch((err) => setError(err));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const ask = (question) => navigate({ to: "/app/chat", search: { q: question } });

  if (error) {
    return <ErrorState message={unwrapError(error)} onRetry={load} />;
  }

  if (!overview) {
    return (
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="h-[260px] animate-pulse rounded-2xl bg-slate-200/50 lg:col-span-8" />
        <div className="h-[260px] animate-pulse rounded-2xl bg-slate-200/40 lg:col-span-4" />
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-[140px] animate-pulse rounded-2xl bg-slate-200/40 lg:col-span-3" />
        ))}
      </div>
    );
  }

  const sparks = overview.sparks || {};

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <HeroCard
        firstName={firstName}
        greeting={greeting()}
        statusLine={`${overview.open_tickets} open ticket${overview.open_tickets === 1 ? "" : "s"}, onboarding ${overview.onboarding_percent}% complete`}
        onAsk={ask}
      />

      <OnboardingMini
        percent={overview.onboarding_percent}
        steps={overview.steps}
        nextStep={overview.next_step}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:col-span-12 lg:grid-cols-4">
        <StatCard
          label="Open tickets"
          value={overview.open_tickets}
          icon={Ticket}
          trendLabel="awaiting a resolution"
          spark={sparks.open_tickets}
        />
        <StatCard
          label="Onboarding"
          value={overview.onboarding_percent}
          suffix="%"
          icon={FileCheck2}
          tone="gradient"
          trendLabel={`${overview.steps.filter((step) => step.status === "done").length} of ${overview.steps.length} steps complete`}
          spark={sparks.onboarding}
        />
        <StatCard
          label="Documents pending"
          value={overview.documents_pending}
          icon={FileClock}
          trendLabel="waiting on a clear scan"
          spark={sparks.documents_pending}
        />
        <StatCard
          label="Questions asked"
          value={overview.questions_asked}
          icon={MessageSquareText}
          trendLabel="every answer cited"
          spark={sparks.questions_asked}
        />
      </div>

      <QuickActions />
      <RecentTickets tickets={overview.recent_tickets} />
    </div>
  );
}