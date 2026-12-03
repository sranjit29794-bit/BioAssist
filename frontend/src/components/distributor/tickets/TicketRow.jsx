import { memo } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import PriorityDot from "@/components/distributor/shared/PriorityDot";
import TicketStatusBadge from "@/components/distributor/shared/TicketStatusBadge";
import { relativeTime } from "@/lib/format";

function TicketRow({ ticket }) {
  return (
    <li>
      <Link
        to="/app/tickets/$ticketId"
        params={{ ticketId: ticket.id }}
        className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70"
      >
        <span className="w-[74px] shrink-0 font-mono text-[11px] text-ink/40">{ticket.id}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-medium text-ink/85">{ticket.subject}</p>
          <p className="mt-0.5 truncate text-[10.5px] text-ink/35">
            {ticket.product_name} · {ticket.category} · updated {relativeTime(ticket.updated_at)}
          </p>
        </div>
        <PriorityDot priority={ticket.priority} />
        <TicketStatusBadge status={ticket.status} />
        <ChevronRight className="size-4 shrink-0 text-ink/25" aria-hidden="true" />
      </Link>
    </li>
  );
}

export default memo(TicketRow);