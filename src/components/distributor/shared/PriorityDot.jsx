import { cn } from "@/lib/utils";

const DOTS = {
  high: "bg-danger",
  medium: "bg-warn",
  low: "bg-sky-400",
};

export default function PriorityDot({ priority = "medium", label = true, className }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[11.5px] capitalize text-ink/55", className)}>
      <span className={cn("size-2 shrink-0 rounded-full", DOTS[priority] || DOTS.medium)} aria-hidden="true" />
      {label ? priority : <span className="sr-only">{priority} priority</span>}
    </span>
  );
}