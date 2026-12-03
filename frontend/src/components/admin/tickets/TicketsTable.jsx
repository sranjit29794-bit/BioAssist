import EmptyState from "@/components/kit/EmptyState";
import Skeleton from "@/components/kit/Skeleton";
import PriorityDot from "@/components/distributor/shared/PriorityDot";
import TicketStatusBadge from "@/components/distributor/shared/TicketStatusBadge";
import { relativeTime } from "@/lib/format";

export default function TicketsTable({
  tickets = [],
  loading = false,
  selected = [],
  onToggle,
  onToggleAll,
  onOpen,
}) {
  const allSelected = tickets.length > 0 && selected.length === tickets.length;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="bg-slate-50/70 text-[10px] uppercase tracking-[0.09em] text-ink/40">
              <th scope="col" className="w-10 pl-4 pr-0 py-2.5">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleAll}
                  aria-label="Select all tickets"
                  className="size-3.5 cursor-pointer accent-brand"
                />
              </th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Ticket</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Category</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Priority</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Status</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Owner</th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">Updated</th>
            </tr>
          </thead>

          <tbody>
            {loading &&
              [0, 1, 2, 3, 4].map((row) => (
                <tr key={`skeleton-${row}`} className="border-t border-slate-100">
                  <td className="py-3.5 pl-4 pr-0">
                    <Skeleton className="size-3.5 rounded" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-4 w-64" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-4 w-16" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-4 w-14" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-5 w-20 rounded-full" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-4 w-24" />
                  </td>
                  <td className="px-4 py-3.5">
                    <Skeleton className="ml-auto h-4 w-12" />
                  </td>
                </tr>
              ))}

            {!loading &&
              tickets.map((ticket) => (
                <tr
                  key={ticket.id}
                  tabIndex={0}
                  aria-label={`Open ${ticket.id}: ${ticket.subject}`}
                  onClick={() => onOpen(ticket.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onOpen(ticket.id);
                    }
                  }}
                  className="cursor-pointer border-t border-slate-100 transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aqua/70"
                >
                  <td className="py-3 pl-4 pr-0" onClick={(event) => event.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selected.includes(ticket.id)}
                      onChange={() => onToggle(ticket.id)}
                      aria-label={`Select ${ticket.id}`}
                      className="size-3.5 cursor-pointer accent-brand"
                    />
                  </td>

                  <td className="px-3 py-3">
                    <div className="flex items-baseline gap-2">
                      <span className="shrink-0 font-mono text-[10.5px] text-ink/40">{ticket.id}</span>
                      <span className="max-w-[320px] min-w-0 truncate text-[12.5px] font-medium text-ink/85">
                        {ticket.subject}
                      </span>
                    </div>
                    <p className="mt-0.5 max-w-[360px] truncate text-[11px] text-ink/40">
                      {ticket.distributor_name}
                    </p>
                  </td>

                  <td className="whitespace-nowrap px-3 py-3 text-[11.5px] text-ink/60">{ticket.category}</td>

                  <td className="px-3 py-3">
                    <PriorityDot priority={ticket.priority} />
                  </td>

                  <td className="px-3 py-3">
                    <TicketStatusBadge status={ticket.status} />
                  </td>

                  <td className="whitespace-nowrap px-3 py-3 text-[11.5px] text-ink/60">
                    {ticket.assigned_to || <span className="text-ink/30">Unassigned</span>}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[10.5px] text-ink/40">
                    {relativeTime(ticket.updated_at)}
                  </td>
                </tr>
              ))}

            {!loading && tickets.length === 0 && (
              <tr>
                <td colSpan={7}>
                  <EmptyState
                    variant="search"
                    title="No tickets match these filters"
                    description="Reset the filters or widen the search to see the rest of the queue."
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}