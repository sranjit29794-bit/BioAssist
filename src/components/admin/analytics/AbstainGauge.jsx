import { motion, useReducedMotion } from "framer-motion";
import { Card } from "@/components/kit/Card";
import { cn } from "@/lib/utils";

const SIZE = 132;
const STROKE = 12;
const TARGET = 10;

export default function AbstainGauge({ value = 0, className }) {
  const reduce = useReducedMotion();
  const radius = (SIZE - STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(100, Math.max(0, Number(value) || 0));
  const withinTarget = pct <= TARGET;

  return (
    <Card className={cn("flex flex-col", className)}>
      <div className="px-5 pt-5">
        <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">Abstain rate</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-ink/50">
          Share of questions the assistant refused to guess on.
        </p>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 py-4">
        <div className="relative" style={{ width: SIZE, height: SIZE }}>
          <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="-rotate-90" aria-hidden="true">
            <defs>
              <linearGradient id="gauge-gradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#22D3EE" />
                <stop offset="60%" stopColor="#0E7490" />
                <stop offset="100%" stopColor="#34D399" />
              </linearGradient>
            </defs>
            <circle cx={SIZE / 2} cy={SIZE / 2} r={radius} fill="none" stroke="#EEF2F6" strokeWidth={STROKE} />
            <motion.circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={radius}
              fill="none"
              stroke="url(#gauge-gradient)"
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={circumference}
              initial={reduce ? false : { strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: circumference * (1 - pct / 100) }}
              transition={reduce ? { duration: 0 } : { duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p className="font-mono text-[26px] font-semibold leading-none tabular text-ink">
              {pct.toFixed(1)}
              <span className="text-[14px]">%</span>
            </p>
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-ink/35">abstained</p>
          </div>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-medium",
            withinTarget ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-warn-ink"
          )}
        >
          <span className={cn("size-1.5 rounded-full", withinTarget ? "bg-emerald-500" : "bg-warn")} />
          {withinTarget ? "Within target" : "Above the 10% target"}
        </span>
      </div>

      <p className="border-t border-slate-100 px-5 py-3 text-[10.5px] text-ink/40">
        Target under 10% · answers without a citation are abstentions
      </p>
    </Card>
  );
}