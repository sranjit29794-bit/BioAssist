import { cn } from "@/lib/utils";

export default function GlassCard({ className, children, dark = false, ...props }) {
  return (
    <div
      className={cn(
        "rounded-2xl border shadow-glass backdrop-blur-xl",
        dark
          ? "border-white/10 bg-white/[0.06] text-white"
          : "border-white/70 bg-white/70 text-ink",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}