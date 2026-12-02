import { Plus, X } from "lucide-react";

const inputClass =
  "h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[12px] text-ink placeholder:text-ink/35 focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15";

export default function SpecsEditor({ value = [], onChange }) {
  const update = (index, key, next) => {
    onChange(value.map((row, i) => (i === index ? { ...row, [key]: next } : row)));
  };

  const remove = (index) => onChange(value.filter((_, i) => i !== index));

  return (
    <div className="space-y-2">
      {value.length === 0 && (
        <p className="rounded-lg bg-canvas px-3 py-2 text-[11.5px] text-ink/45">
          No specifications yet. Add the numbers a distributor will compare.
        </p>
      )}

      {value.map((row, index) => (
        <div key={index} className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            value={row.label}
            onChange={(event) => update(index, "label", event.target.value)}
            placeholder="Throughput"
            className={inputClass}
            aria-label={`Specification ${index + 1} label`}
          />
          <input
            value={row.value}
            onChange={(event) => update(index, "value", event.target.value)}
            placeholder="480 tests / hour"
            className={inputClass}
            aria-label={`Specification ${index + 1} value`}
          />
          <button
            type="button"
            onClick={() => remove(index)}
            aria-label="Remove specification"
            className="flex size-8 shrink-0 items-center justify-center self-end rounded-lg text-ink/35 transition-colors hover:bg-red-50 hover:text-danger sm:self-auto"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={() => onChange([...value, { label: "", value: "" }])}
        className="inline-flex items-center gap-1 text-[11.5px] font-medium text-brand transition-colors hover:text-brand-dark"
      >
        <Plus className="size-3" aria-hidden="true" />
        Add specification
      </button>
    </div>
  );
}