import { useReducedMotion } from "framer-motion";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/kit/Card";
import ChartTip from "@/components/admin/shared/ChartTip";
import { cn } from "@/lib/utils";

const Legend = ({ color, label, value, dashed = false }) => (
  <span className="inline-flex items-center gap-1.5 text-[11px] text-ink/50">
    <span
      className={cn("h-0.5 w-4 rounded-full", dashed && "opacity-60")}
      style={{ background: color }}
      aria-hidden="true"
    />
    {label}
    <span className="font-mono text-[11px] font-medium text-ink/70">{value}</span>
  </span>
);

export default function QuestionsChart({
  data = [],
  className,
  title = "Questions per day",
  subtitle = "Assistant activity across every distributor, last 7 days.",
}) {
  const reduce = useReducedMotion();
  const total = data.reduce((sum, day) => sum + day.questions, 0);
  const abstained = data.reduce((sum, day) => sum + day.abstained, 0);

  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">{title}</h2>
          <p className="mt-1 text-[12px] text-ink/50">{subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          <Legend color="#0E7490" label="Asked" value={total} />
          <Legend color="#F59E0B" label="Abstained" value={abstained} dashed />
        </div>
      </div>

      <div
        className="h-[228px] px-2 pb-3 pt-4"
        role="img"
        aria-label={`Questions per day: ${total} asked, ${abstained} abstained`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="questions-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0E7490" stopOpacity={0.28} />
                <stop offset="100%" stopColor="#22D3EE" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: "#64748B" }}
              axisLine={false}
              tickLine={false}
              tickMargin={8}
              minTickGap={18}
            />
            <YAxis
              tick={{ fontSize: 10, fill: "#94A3B8" }}
              axisLine={false}
              tickLine={false}
              width={38}
              allowDecimals={false}
            />
            <Tooltip content={<ChartTip />} cursor={{ stroke: "#CBD5E1", strokeDasharray: "3 3" }} />
            <Area
              type="monotone"
              dataKey="questions"
              name="Asked"
              stroke="#0E7490"
              strokeWidth={2}
              fill="url(#questions-fill)"
              isAnimationActive={!reduce}
            />
            <Area
              type="monotone"
              dataKey="abstained"
              name="Abstained"
              stroke="#F59E0B"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              fill="transparent"
              isAnimationActive={!reduce}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}