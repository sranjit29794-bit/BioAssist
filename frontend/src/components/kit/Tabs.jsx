import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export default function Tabs({ tabs = [], value, onChange, id = "tabs", variant = "pill", className }) {
  if (variant === "underline") {
    return (
      <div className={cn("flex gap-1 border-b border-slate-200", className)} role="tablist">
        {tabs.map((tab) => {
          const active = tab.value === value;
          return (
            <button
              key={tab.value}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => onChange?.(tab.value)}
              className={cn(
                "relative flex items-center gap-1.5 px-3 py-2.5 text-[13px] font-medium transition-colors",
                active ? "text-ink" : "text-ink/45 hover:text-ink/70"
              )}
            >
              {tab.icon && <tab.icon className="size-4" aria-hidden="true" />}
              {tab.label}
              {active && (
                <motion.span
                  layoutId={`${id}-underline`}
                  className="absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-signature"
                  transition={{ type: "spring", stiffness: 420, damping: 36 }}
                />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={cn("inline-flex gap-1 rounded-xl bg-slate-100/80 p-1", className)} role="tablist">
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange?.(tab.value)}
            className={cn(
              "relative flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-medium transition-colors",
              active ? "text-white" : "text-ink/55 hover:text-ink"
            )}
          >
            {active && (
              <motion.span
                layoutId={`${id}-pill`}
                className="absolute inset-0 rounded-lg bg-signature-primary shadow-sm"
                transition={{ type: "spring", stiffness: 420, damping: 36 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {tab.icon && <tab.icon className="size-3.5" aria-hidden="true" />}
              {tab.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}