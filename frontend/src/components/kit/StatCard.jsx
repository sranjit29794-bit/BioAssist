import { motion, useReducedMotion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { useCountUp } from "@/hooks/useCountUp";
import { cn } from "@/lib/utils";

const formatter = (value, decimals) =>
  Number(value).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

export default function StatCard({
  label,
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
  icon: Icon,
  trend,
  trendLabel,
  spark,
  tone = "light",
  invertTrend = false,
  className,
}) {
  const reduce = useReducedMotion();
  const animated = useCountUp(Number(value) || 0);
  const up = (trend ?? 0) >= 0;
  const positive = invertTrend ? !up : up;
  const gradient = tone === "gradient";

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "relative overflow-hidden rounded-2xl border p-5 shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift",
        gradient
          ? "border-transparent bg-signature text-ink"
          : "border-slate-200/70 bg-white text-ink",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className={cn(
            "text-[11px] font-semibold uppercase tracking-[0.1em]",
            gradient ? "text-ink/60" : "text-ink/45"
          )}
        >
          {label}
        </p>
        {Icon && (
          <span
            className={cn(
              "flex size-8 items-center justify-center rounded-lg",
              gradient ? "bg-ink/10 text-ink/70" : "bg-brand/10 text-brand"
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
      </div>

      <div className="mt-3 flex items-end gap-2">
        <p className="font-mono text-[30px] font-semibold leading-none tracking-tight tabular">
          {prefix}
          {formatter(animated, decimals)}
          {suffix}
        </p>
        {typeof trend === "number" && (
          <span
            className={cn(
              "mb-0.5 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono text-[10.5px] font-medium",
              positive ? "bg-emerald-500/15 text-emerald-700" : "bg-red-500/15 text-red-700",
              gradient && (positive ? "bg-ink/10 text-ink/80" : "bg-ink/10 text-ink/80")
            )}
          >
            {up ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
            {Math.abs(trend)}%
          </span>
        )}
      </div>

      {trendLabel && (
        <p className={cn("mt-1.5 text-[11.5px]", gradient ? "text-ink/55" : "text-ink/40")}>
          {trendLabel}
        </p>
      )}

      {spark?.length > 0 && (
        <div className="mt-3 h-10 w-full" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={spark.map((v, i) => ({ i, v }))} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={`spark-${label.replace(/\s+/g, "-")}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={gradient ? "#0B1B2B" : "#0E7490"} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={gradient ? "#0B1B2B" : "#22D3EE"} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="v"
                stroke={gradient ? "#0B1B2B" : "#0E7490"}
                strokeWidth={1.6}
                fill={`url(#spark-${label.replace(/\s+/g, "-")})`}
                isAnimationActive={!reduce}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </motion.div>
  );
}