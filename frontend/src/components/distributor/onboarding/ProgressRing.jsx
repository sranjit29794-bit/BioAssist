import { motion, useReducedMotion } from "framer-motion";

export default function ProgressRing({ value = 0, size = 176, stroke = 12 }) {
  const reduce = useReducedMotion();
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, value)) / 100) * circumference;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id="readiness-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0E7490" />
            <stop offset="60%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#34D399" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#E2E8F0" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#readiness-ring)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={reduce ? false : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-[36px] font-semibold leading-none tabular text-ink">
          {Math.round(value)}
          <span className="text-[16px] text-ink/35">%</span>
        </span>
        <span className="mt-1 text-[10px] uppercase tracking-[0.14em] text-ink/40">complete</span>
      </div>
    </div>
  );
}