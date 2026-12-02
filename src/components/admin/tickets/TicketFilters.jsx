import { ChevronDown, RotateCcw } from "lucide-react";
import SearchInput from "@/components/kit/SearchInput";
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITY_OPTIONS,
  TICKET_STATUS_OPTIONS,
} from "@/lib/ticketOptions";

function FilterSelect({ label, value, onChange, options }) {
  return (
    <label className="relative inline-flex">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-8 text-[12.5px] text-ink/70 focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink/35"
        aria-hidden="true"
      />
    </label>
  );
}

const withAll = (label, options) => [{ value: "all", label }, ...options];

export default function TicketFilters({
  status,
  priority,
  category,
  query,
  onStatus,
  onPriority,
  onCategory,
  onQuery,
  onReset,
}) {
  const dirty = status !== "all" || priority !== "all" || category !== "all" || query.trim() !== "";

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <FilterSelect
        label="Status"
        value={status}
        onChange={onStatus}
        options={withAll("All statuses", TICKET_STATUS_OPTIONS)}
      />
      <FilterSelect
        label="Priority"
        value={priority}
        onChange={onPriority}
        options={withAll("All priorities", TICKET_PRIORITY_OPTIONS)}
      />
      <FilterSelect
        label="Category"
        value={category}
        onChange={onCategory}
        options={withAll(
          "All categories",
          TICKET_CATEGORIES.map((item) => ({ value: item, label: item }))
        )}
      />

      {dirty && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-[12px] font-medium text-ink/45 transition-colors hover:bg-slate-100 hover:text-ink"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Reset
        </button>
      )}

      <SearchInput
        value={query}
        onChange={onQuery}
        placeholder="Search ticket, subject or distributor…"
        className="ml-auto w-full sm:w-64"
      />
    </div>
  );
}