import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "low", label: "Low", dot: "bg-sky-400" },
  { value: "medium", label: "Medium", dot: "bg-warn" },
  { value: "high", label: "High", dot: "bg-danger" },
];

export default function PriorityControl({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Priority" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100/80 p-1">
      {OPTIONS.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex h-9 items-center justify-center gap-1.5 rounded-lg text-[12.5px] font-medium transition-all",
              active ? "bg-white text-ink shadow-sm" : "text-ink/50 hover:text-ink"
            )}
          >
            <span className={cn("size-2 rounded-full", option.dot)} aria-hidden="true" />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}