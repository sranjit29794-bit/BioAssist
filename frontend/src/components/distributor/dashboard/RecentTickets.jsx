import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Card } from "@/components/kit/Card";
import PriorityDot from "@/components/distributor/shared/PriorityDot";
import TicketStatusBadge from "@/components/distributor/shared/TicketStatusBadge";
import { relativeTime } from "@/lib/format";

export default function RecentTickets({ tickets = [] }) {
  return (
    <Card className="lg:col-span-12">
      <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
        <div>
          <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">Recent service requests</h2>
          <p className="mt-0.5 text-[12px] text-ink/45">Every request carries its own support thread and timeline.</p>
        </div>
        <Link
          to="/app/tickets"
          className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-brand hover:underline"
        >
          View all
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>

      <ul className="divide-y divide-slate-100 border-t border-slate-100">
        {tickets.map((ticket) => (
          <li key={ticket.id}>
            <Link
              to="/app/tickets/$ticketId"
              params={{ ticketId: ticket.id }}
              className="flex flex-wrap items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-50/70"
            >
              <span className="font-mono text-[11px] text-ink/40">{ticket.id}</span>
              <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-ink/85">{ticket.subject}</span>
              <PriorityDot priority={ticket.priority} />
              <TicketStatusBadge status={ticket.status} />
              <span className="w-16 shrink-0 text-right font-mono text-[10.5px] text-ink/30">
                {relativeTime(ticket.updated_at)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}