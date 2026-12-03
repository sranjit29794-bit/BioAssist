export default function ChartTip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
      <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink/40">{label}</p>
      <div className="mt-1 space-y-0.5">
        {payload.map((entry) => {
          const swatch = String(entry.color || entry.fill || "").startsWith("url(")
            ? "#0E7490"
            : entry.color || entry.fill;
          return (
            <p key={entry.dataKey} className="flex items-center gap-1.5 text-[11.5px] text-ink/60">
              <span className="size-1.5 rounded-full" style={{ background: swatch }} aria-hidden="true" />
              {entry.name}
              <span className="ml-auto pl-3 font-mono font-medium text-ink">{entry.value}</span>
            </p>
          );
        })}
      </div>
    </div>
  );
}