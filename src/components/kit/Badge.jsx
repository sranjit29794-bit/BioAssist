import { cn } from "@/lib/utils";

const TONES = {
  neutral: "bg-slate-100 text-ink/70 border-slate-200",
  brand: "bg-brand/10 text-brand border-brand/20",
  info: "bg-cyan-50 text-[#0E7490] border-cyan-200",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warning: "bg-amber-50 text-warn-ink border-amber-200",
  danger: "bg-red-50 text-[#B91C1C] border-red-200",
  dark: "bg-ink text-white/85 border-white/10",
};

const DOTS = {
  neutral: "bg-ink/35",
  brand: "bg-brand",
  info: "bg-aqua",
  success: "bg-success",
  warning: "bg-warn",
  danger: "bg-danger",
  dark: "bg-mint",
};

export const STATUS_TONES = {
  open: "warning",
  in_progress: "info",
  waiting_on_distributor: "brand",
  resolved: "success",
  closed: "neutral",
  pending: "warning",
  approved: "success",
  rejected: "danger",
  active: "success",
  inactive: "neutral",
  verified: "success",
};

export default function Badge({ tone = "neutral", children, dot = false, mono = false, className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-5",
        mono && "font-mono tracking-tight",
        TONES[tone] || TONES.neutral,
        className
      )}
    >
      {dot && <span className={cn("size-1.5 rounded-full", DOTS[tone] || DOTS.neutral)} />}
      {children}
    </span>
  );
}