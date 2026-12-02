import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export default function ProgressBar({ value = 0, label, showValue = false, size = "md", tone = "gradient", className }) {
  const reduce = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div className={cn("w-full", className)}>
      {(label || showValue) && (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          {label && <span className="text-[12px] font-medium text-ink/65">{label}</span>}
          {showValue && <span className="font-mono text-[11px] tabular text-ink/45">{Math.round(clamped)}%</span>}
        </div>
      )}
      <div
        className={cn("w-full overflow-hidden rounded-full bg-slate-200/70", size === "sm" ? "h-1.5" : "h-2")}
        role="progressbar"
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <motion.div
          initial={reduce ? false : { width: 0 }}
          animate={{ width: `${clamped}%` }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className={cn("h-full rounded-full", tone === "gradient" ? "bg-signature" : "bg-brand")}
        />
      </div>
    </div>
  );
}