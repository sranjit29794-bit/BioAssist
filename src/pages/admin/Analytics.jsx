import { useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";
import EmptyState from "@/components/kit/EmptyState";
import ErrorState from "@/components/kit/ErrorState";
import Skeleton from "@/components/kit/Skeleton";
import Tabs from "@/components/kit/Tabs";
import PageHeader from "@/components/layout/PageHeader";
import QuestionsChart from "@/components/admin/dashboard/QuestionsChart";
import AbstainGauge from "@/components/admin/analytics/AbstainGauge";
import ResolutionTime from "@/components/admin/analytics/ResolutionTime";
import TopProducts from "@/components/admin/analytics/TopProducts";
import UnansweredList from "@/components/admin/analytics/UnansweredList";
import { getAnalytics } from "@/api/admin";
import { unwrapError } from "@/api/client";

const RANGES = [
  { value: "7", label: "7 days" },
  { value: "14", label: "14 days" },
  { value: "30", label: "30 days" },
];

function AnalyticsSkeleton() {
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-[318px] rounded-2xl lg:col-span-8" />
        <Skeleton className="h-[318px] rounded-2xl lg:col-span-4" />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <Skeleton className="h-[280px] rounded-2xl lg:col-span-7" />
        <Skeleton className="h-[280px] rounded-2xl lg:col-span-5" />
      </div>
      <Skeleton className="mt-4 h-[280px] rounded-2xl" />
    </>
  );
}

export default function Analytics() {
  const [range, setRange] = useState("30");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setData(null);
    setError(null);
    getAnalytics({ range })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (active) setError(err);
      });
    return () => {
      active = false;
    };
  }, [range, reloadKey]);

  return (
    <>
      <PageHeader
        eyebrow="Insights"
        title="Analytics"
        icon={BarChart3}
        description="Assistant demand, answer quality and the gaps in the approved documentation."
        actions={<Tabs tabs={RANGES} value={range} onChange={setRange} id="analytics-range" />}
      />

      {error ? (
        <ErrorState message={unwrapError(error)} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : !data ? (
        <AnalyticsSkeleton />
      ) : !data.questions_over_time?.length ? (
        <div className="rounded-2xl border border-slate-200/70 bg-white shadow-card">
          <EmptyState
            title="No analytics for this range"
            description="Try a wider date range once the assistant has handled some questions."
          />
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-12">
            <QuestionsChart
              data={data.questions_over_time || []}
              className="lg:col-span-8"
              title="Questions over time"
              subtitle={`Assistant questions across the last ${range} days.`}
            />
            <AbstainGauge value={data.abstain_rate} className="lg:col-span-4" />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            <TopProducts items={data.top_products} className="lg:col-span-7" />
            <ResolutionTime resolution={data.resolution} className="lg:col-span-5" />
          </div>

          <div className="mt-4">
            <UnansweredList items={data.top_unanswered} />
          </div>
        </>
      )}
    </>
  );
}