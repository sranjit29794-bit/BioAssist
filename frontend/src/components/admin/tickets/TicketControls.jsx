import { Card } from "@/components/kit/Card";
import { TICKET_STATUS_OPTIONS } from "@/lib/ticketOptions";
import { cn } from "@/lib/utils";

const selectClass =
  "mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[12.5px] text-ink focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15 disabled:opacity-60";

export default function TicketControls({ ticket, team = [], saving, onStatus, onAssign }) {
  return (
    <Card className="p-5">
      <h2 className="font-heading text-[14px] font-semibold text-ink">Manage</h2>
      <p className="mt-1 text-[11.5px] leading-relaxed text-ink/45">
        Changes apply immediately and are written to the history timeline.
      </p>

      <div className="mt-4">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/40">Status</span>
        <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100/80 p-1">
          {TICKET_STATUS_OPTIONS.map((option) => {
            const active = ticket.status === option.value;
            return (
              <button
                key={option.value}
                type="button"
                disabled={saving}
                onClick={() => onStatus(option.value)}
                aria-pressed={active}
                className={cn(
                  "h-8 rounded-lg text-[11px] font-medium transition-all disabled:cursor-not-allowed",
                  active ? "bg-white text-ink shadow-sm" : "text-ink/50 hover:text-ink"
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <label className="mt-4 block">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/40">Assigned to</span>
        <select
          value={ticket.assigned_to || ""}
          disabled={saving}
          onChange={(event) => onAssign(event.target.value)}
          className={selectClass}
        >
          <option value="">Unassigned</option>
          {team.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>

      {saving && (
        <p className="mt-3 font-mono text-[9.5px] uppercase tracking-[0.12em] text-brand">Saving…</p>
      )}
    </Card>
  );
}