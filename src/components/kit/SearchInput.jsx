import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export default function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  onClear,
  kbd,
  className,
  ...props
}) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink/35" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={placeholder}
        aria-label={props["aria-label"] || placeholder}
        className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-16 text-[13px] text-ink placeholder:text-ink/35 focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15"
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            onChange?.("");
            onClear?.();
          }}
          aria-label="Clear search"
          className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-ink/35 hover:bg-slate-100 hover:text-ink"
        >
          <X className="size-3.5" />
        </button>
      ) : (
        kbd && (
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-ink/40">
            {kbd}
          </kbd>
        )
      )}
    </div>
  );
}