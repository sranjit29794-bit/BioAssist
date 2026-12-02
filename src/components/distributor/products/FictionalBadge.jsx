import Badge from "@/components/kit/Badge";
import { cn } from "@/lib/utils";

export default function FictionalBadge({ className }) {
  return (
    <Badge tone="neutral" className={cn("border-slate-300/70 bg-white/70 font-mono text-[9.5px] uppercase tracking-[0.1em]", className)}>
      Fictional
    </Badge>
  );
}