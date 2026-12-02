import { useReducedMotion } from "framer-motion";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/kit/Card";
import ChartTip from "@/components/admin/shared/ChartTip";
import { cn } from "@/lib/utils";

export default function CategoryBars({ data = [], className }) {
  const reduce = useReducedMotion();
  const total = data.reduce((sum, row) => sum + row.count, 0);

  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">Tickets by category</h2>
          <p className="mt-1 text-[12px] text-ink/50">Last 30 days.</p>
        </div>
        <span className="font-mono text-[11px] tabular text-ink/45">{total} tickets</span>
      </div>

      <div
        className="h-[210px] px-2 pb-3 pt-4"
        role="img"
        aria-label={`Tickets by category: ${data.map((row) => `${row.category} ${row.count}`).join(", ")}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 8, left: -20, bottom: 0 }} barCategoryGap="26%">
            <defs>
              <linearGradient id="category-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22D3EE" />
                <stop offset="100%" stopColor="#0E7490" />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
            <XAxis
              dataKey="category"
              tick={{ fontSize: 9.5, fill: "#64748B" }}
              axisLine={false}
              tickLine={false}
              interval={0}
              tickMargin={6}
            />
            <YAxis
              tick={{ fontSize: 10, fill: "#94A3B8" }}
              axisLine={false}
              tickLine={false}
              width={34}
              allowDecimals={false}
            />
            <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(14,116,144,0.05)" }} />
            <Bar
              dataKey="count"
              name="Tickets"
              fill="url(#category-fill)"
              radius={[6, 6, 0, 0]}
              maxBarSize={34}
              isAnimationActive={!reduce}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}