import { Card } from "@/components/kit/Card";
import { cn } from "@/lib/utils";

export default function ResolutionTime({ resolution, className }) {
  if (!resolution) return null;
  const { avg_hours: average, target_hours: target, change, by_priority: byPriority = [] } = resolution;
  const max = Math.max(1, ...byPriority.map((row) => row.hours));

  return (
    <Card className={cn("flex flex-col", className)}>
      <div className="px-5 pt-5">
        <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">Resolution time</h2>
        <p className="mt-1 text-[12px] text-ink/50">Average time to close a service request.</p>
      </div>

      <div className="px-5 pt-4">
        <div className="flex items-end gap-2">
          <p className="font-mono text-[32px] font-semibold leading-none tabular text-ink">{average}</p>
          <span className="mb-0.5 text-[12px] text-ink/45">hours</span>
          {typeof change === "number" && (
            <span className="mb-1 ml-auto rounded-full bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700">
              {change}%
            </span>
          )}
        </div>
        <p className="mt-1 text-[11px] text-ink/40">Target under {target} hours</p>
      </div>

      <ul className="mt-4 flex-1 space-y-3 px-5 pb-5">
        {byPriority.map((row) => (
          <li key={row.priority} className="grid grid-cols-[52px_1fr_40px] items-center gap-2">
            <span className="text-[11px] capitalize text-ink/50">{row.priority}</span>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-brand/70"
                style={{ width: `${(row.hours / max) * 100}%` }}
              />
            </div>
            <span className="text-right font-mono text-[10.5px] tabular text-ink/55">{row.hours}h</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}