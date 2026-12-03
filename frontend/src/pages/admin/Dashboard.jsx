import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Activity, BookOpen, MessageSquareText, Ticket, Users } from "lucide-react";
import ErrorState from "@/components/kit/ErrorState";
import Skeleton from "@/components/kit/Skeleton";
import StatCard from "@/components/kit/StatCard";
import PageHeader from "@/components/layout/PageHeader";
import CategoryBars from "@/components/admin/dashboard/CategoryBars";
import LatestTickets from "@/components/admin/dashboard/LatestTickets";
import QuestionsChart from "@/components/admin/dashboard/QuestionsChart";
import SystemHealthCard from "@/components/admin/dashboard/SystemHealthCard";
import { getAdminOverview } from "@/api/admin";
import { unwrapError } from "@/api/client";

function DashboardSkeleton() {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {[0, 1, 2, 3, 4].map((item) => (
          <Skeleton
            key={item}
            className={`h-[142px] rounded-2xl ${
              item < 3 ? "lg:col-span-2" : item === 3 ? "col-span-1 lg:col-span-3" : "col-span-2 lg:col-span-3"
            }`}
          />
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-[300px] rounded-2xl lg:col-span-8" />
        <Skeleton className="h-[300px] rounded-2xl lg:col-span-4" />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-[280px] rounded-2xl lg:col-span-5" />
        <Skeleton className="h-[280px] rounded-2xl lg:col-span-7" />
      </div>
    </>
  );
}

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setError(null);
    getAdminOverview()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (active) setError(err);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  return (
    <>
      <PageHeader
        eyebrow="Control room"
        title="Operations overview"
        description="Distributor accounts, the approved knowledge base and the live service queue in one view."
        actions={
          <Link
            to="/admin/tickets"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-signature-primary px-3.5 text-[13px] font-medium text-white shadow-glow transition-all hover:brightness-110"
          >
            <Ticket className="size-4" aria-hidden="true" />
            Open ticket queue
          </Link>
        }
      />

      {error ? (
        <ErrorState message={unwrapError(error)} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : !data ? (
        <DashboardSkeleton />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <StatCard
              label="Total distributors"
              value={data.stats.total_distributors}
              icon={Users}
              trend={data.trends.total_distributors}
              trendLabel="2 joined in 30 days"
              spark={data.sparks.total_distributors}
              className="lg:col-span-2"
            />
            <StatCard
              label="Open tickets"
              value={data.stats.open_tickets}
              icon={Ticket}
              trend={data.trends.open_tickets}
              trendLabel="2 fewer than last week"
              invertTrend
              tone="gradient"
              className="lg:col-span-2"
            />
            <StatCard
              label="Indexed manuals"
              value={data.stats.indexed_manuals}
              icon={BookOpen}
              trend={data.trends.indexed_manuals}
              trendLabel="1 indexing now"
              spark={data.sparks.indexed_manuals}
              className="lg:col-span-2"
            />
            <StatCard
              label="Questions this week"
              value={data.stats.questions_this_week}
              icon={MessageSquareText}
              trend={data.trends.questions_this_week}
              trendLabel="vs 246 last week"
              spark={data.sparks.questions_this_week}
              className="col-span-1 lg:col-span-3"
            />
            <StatCard
              label="Abstain rate"
              value={data.stats.abstain_rate}
              decimals={1}
              suffix="%"
              icon={Activity}
              trend={data.trends.abstain_rate}
              trendLabel="11.0% last week"
              invertTrend
              spark={data.sparks.abstain_rate}
              className="col-span-2 lg:col-span-3"
            />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            <QuestionsChart data={data.questions_per_day} className="lg:col-span-8" />
            <SystemHealthCard items={data.system_health} className="lg:col-span-4" />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            <CategoryBars data={data.tickets_by_category} className="lg:col-span-5" />
            <LatestTickets tickets={data.latest_tickets} className="lg:col-span-7" />
          </div>
        </>
      )}
    </>
  );
}