import { Card } from "@/components/kit/Card";
import { cn } from "@/lib/utils";

function HealthDot() {
  return (
    <span className="relative flex size-2" aria-hidden="true">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
      <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
    </span>
  );
}

export default function SystemHealthCard({ items = [], className }) {
  const healthy = items.every((item) => item.status === "operational");

  return (
    <Card className={cn("flex flex-col", className)}>
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">System health</h2>
          <p className="mt-1 text-[12px] text-ink/50">Live checks across the retrieval stack.</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700">
          <HealthDot />
          {healthy ? "All systems normal" : "Degraded"}
        </span>
      </div>

      <ul className="mt-3 flex-1 divide-y divide-slate-100 px-5">
        {items.map((item) => (
          <li key={item.name} className="flex items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-2.5">
              <HealthDot />
              <div>
                <p className="text-[12.5px] font-medium text-ink/85">{item.name}</p>
                <p className="font-mono text-[10px] text-ink/35">{item.detail}</p>
              </div>
            </div>
            <span className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-emerald-600">Operational</span>
          </li>
        ))}
      </ul>

      <p className="border-t border-slate-100 px-5 py-3 font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink/30">
        Checked just now · mock telemetry
      </p>
    </Card>
  );
}