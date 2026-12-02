import { useState } from "react";
import { Activity, Ticket, Users } from "lucide-react";
import Badge from "@/components/kit/Badge";
import Button from "@/components/kit/Button";
import { Card } from "@/components/kit/Card";
import DataTable from "@/components/kit/DataTable";
import GlassCard from "@/components/kit/GlassCard";
import StatCard from "@/components/kit/StatCard";

const ROWS = [
  { id: "SR-1042", subject: "Reagent probe alignment", priority: "high", status: "in_progress" },
  { id: "SR-1041", subject: "Onboarding document rejection", priority: "medium", status: "open" },
  { id: "SR-1039", subject: "Calibration drift on BA-220", priority: "high", status: "waiting_on_distributor" },
];

const STATUS_TONE = { open: "warning", in_progress: "info", waiting_on_distributor: "brand", resolved: "success" };
const PRIORITY_TONE = { high: "danger", medium: "warning", low: "neutral" };

const columns = [
  { key: "id", header: "Ticket", mono: true, sortable: true },
  { key: "subject", header: "Subject", sortable: true },
  {
    key: "priority",
    header: "Priority",
    sortable: true,
    render: (row) => <Badge tone={PRIORITY_TONE[row.priority]}>{row.priority}</Badge>,
  },
  {
    key: "status",
    header: "Status",
    render: (row) => <Badge tone={STATUS_TONE[row.status]}>{row.status.replaceAll("_", " ")}</Badge>,
  },
];

export default function DataSection() {
  const [loading, setLoading] = useState(false);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card hover className="p-5">
          <p className="font-heading text-[13px] font-semibold text-ink">Card</p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink/50">
            Rounded-2xl surface, hairline border, soft layered shadow, optional hover lift.
          </p>
        </Card>
        <GlassCard className="relative overflow-hidden p-5">
          <div className="pointer-events-none absolute inset-0 bg-signature-soft" aria-hidden="true" />
          <div className="relative">
            <p className="font-heading text-[13px] font-semibold text-ink">GlassCard</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink/50">
              Frosted surface for floating panels over the canvas or a gradient wash.
            </p>
          </div>
        </GlassCard>
        <GlassCard dark className="relative overflow-hidden bg-ink p-5">
          <div className="hex-grid pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative">
            <p className="font-heading text-[13px] font-semibold text-white">GlassCard · dark</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/50">
              For dark ink surfaces: sidebar cards, hero panels, overlays.
            </p>
          </div>
        </GlassCard>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Open tickets" value={17} icon={Ticket} trend={-9} trendLabel="vs. last month" spark={[8, 12, 9, 14, 11, 13, 17]} />
        <StatCard label="Active distributors" value={48} icon={Users} trend={6} trendLabel="4 joined this month" spark={[36, 38, 41, 42, 45, 47, 48]} />
        <StatCard label="Resolution rate" value={94} suffix="%" icon={Activity} tone="gradient" trendLabel="target 90%" />
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink/35">DataTable</p>
          <Button variant="secondary" size="sm" onClick={() => setLoading((value) => !value)}>
            {loading ? "Show rows" : "Show skeleton"}
          </Button>
        </div>
        <DataTable
          columns={columns}
          rows={ROWS}
          loading={loading}
          empty={{ title: "No tickets yet", description: "New service requests will appear here." }}
        />
      </div>
    </div>
  );
}