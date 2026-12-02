import { useEffect, useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { CornerDownLeft, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export default function CommandPalette({ open, onOpenChange, items = [], placeholder = "Search pages and actions…" }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) =>
      `${item.label} ${item.group || ""} ${item.keywords || ""}`.toLowerCase().includes(needle)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
    }
  }, [open]);

  useEffect(() => {
    if (active > results.length - 1) setActive(Math.max(0, results.length - 1));
  }, [results.length, active]);

  const run = (item) => {
    if (!item) return;
    onOpenChange?.(false);
    item.onSelect?.();
  };

  const grouped = results.reduce((acc, item) => {
    const group = item.group || "General";
    acc[group] = acc[group] || [];
    acc[group].push(item);
    return acc;
  }, {});

  let flatIndex = -1;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-ink/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className="fixed left-1/2 top-[12vh] z-[70] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((index) => Math.min(index + 1, results.length - 1));
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => Math.max(index - 1, 0));
            }
            if (event.key === "Enter") {
              event.preventDefault();
              run(results[active]);
            }
          }}
        >
          <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Jump to a page or run an action.
          </DialogPrimitive.Description>

          <div className="flex items-center gap-2.5 border-b border-slate-100 px-4">
            <Search className="size-4 shrink-0 text-ink/35" aria-hidden="true" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={placeholder}
              className="h-12 w-full bg-transparent text-[13.5px] text-ink placeholder:text-ink/35 focus:outline-none"
            />
            <kbd className="hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-ink/40 sm:block">
              ESC
            </kbd>
          </div>

          <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-2">
            {results.length === 0 && (
              <p className="px-3 py-8 text-center text-[12.5px] text-ink/40">
                No matches for “{query}”.
              </p>
            )}

            {Object.entries(grouped).map(([group, groupItems]) => (
              <div key={group} className="mb-1">
                <p className="px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink/35">
                  {group}
                </p>
                {groupItems.map((item) => {
                  flatIndex += 1;
                  const index = flatIndex;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id || item.label}
                      type="button"
                      onMouseEnter={() => setActive(index)}
                      onClick={() => run(item)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                        active === index ? "bg-canvas text-ink" : "text-ink/65 hover:bg-canvas/70"
                      )}
                    >
                      {Icon ? (
                        <Icon className="size-4 shrink-0 text-brand" aria-hidden="true" />
                      ) : (
                        <span className="size-1.5 rounded-full bg-brand/40" />
                      )}
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.hint && <span className="font-mono text-[10px] text-ink/30">{item.hint}</span>}
                      {active === index && <CornerDownLeft className="size-3 text-ink/30" />}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-4 border-t border-slate-100 bg-slate-50/60 px-4 py-2 font-mono text-[10px] text-ink/35">
            <span>↑↓ navigate</span>
            <span>↵ open</span>
            <span className="ml-auto">BioAssist AI</span>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}