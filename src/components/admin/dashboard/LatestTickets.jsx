import { useNavigate } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Card } from "@/components/kit/Card";
import TicketStatusBadge from "@/components/distributor/shared/TicketStatusBadge";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function LatestTickets({ tickets = [], className }) {
  const navigate = useNavigate();
  const open = (ticketId) => navigate({ to: "/admin/tickets/$ticketId", params: { ticketId } });

  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <div>
          <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">Latest tickets</h2>
          <p className="mt-1 text-[12px] text-ink/50">Most recent activity in the service queue.</p>
        </div>
        <button
          type="button"
          onClick={() => navigate({ to: "/admin/tickets" })}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand transition-colors hover:text-brand-dark"
        >
          View queue
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="overflow-x-auto border-t border-slate-100">
        <table className="w-full min-w-[440px] border-collapse text-left">
          <thead>
            <tr className="bg-slate-50/70 text-[10px] uppercase tracking-[0.09em] text-ink/40">
              <th scope="col" className="px-5 py-2 font-semibold">Ticket</th>
              <th scope="col" className="px-3 py-2 font-semibold">Subject</th>
              <th scope="col" className="px-3 py-2 font-semibold">Status</th>
              <th scope="col" className="px-5 py-2 text-right font-semibold">Updated</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((ticket) => (
              <tr
                key={ticket.id}
                tabIndex={0}
                aria-label={`Open ${ticket.id}: ${ticket.subject}`}
                onClick={() => open(ticket.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    open(ticket.id);
                  }
                }}
                className="cursor-pointer border-t border-slate-100 transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aqua/70"
              >
                <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] text-ink/55">{ticket.id}</td>
                <td className="max-w-[220px] px-3 py-3">
                  <p className="truncate text-[12.5px] font-medium text-ink/85">{ticket.subject}</p>
                  <p className="truncate text-[11px] text-ink/40">{ticket.distributor_name}</p>
                </td>
                <td className="px-3 py-3">
                  <TicketStatusBadge status={ticket.status} />
                </td>
                <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-[10.5px] text-ink/40">
                  {relativeTime(ticket.updated_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}