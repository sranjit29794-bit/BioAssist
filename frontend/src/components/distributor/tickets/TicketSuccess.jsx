import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Card } from "@/components/kit/Card";
import TicketStatusBadge from "@/components/distributor/shared/TicketStatusBadge";

export default function TicketSuccess({ ticket }) {
  return (
    <Card className="mx-auto max-w-xl p-8 text-center">
      <svg viewBox="0 0 52 52" className="mx-auto size-16" aria-hidden="true">
        <motion.circle
          cx="26"
          cy="26"
          r="23"
          fill="none"
          stroke="#10B981"
          strokeWidth="2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.6, ease: "easeInOut" }}
        />
        <motion.path
          d="M15 27l7 7 15-15"
          fill="none"
          stroke="#10B981"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: 0.45, duration: 0.4, ease: "easeOut" }}
        />
      </svg>

      <h1 className="mt-4 font-heading text-[21px] font-semibold tracking-tight text-ink">Request received</h1>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink/50">
        Your service request is open and the Biorad support team has been notified. You will get an update in the
        thread as soon as it is assigned.
      </p>

      <div className="mt-5 inline-flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <span className="font-mono text-[14px] font-semibold text-ink">{ticket.id}</span>
        <TicketStatusBadge status={ticket.status} />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Link
          to="/app/tickets/$ticketId"
          params={{ ticketId: ticket.id }}
          className="inline-flex h-10 items-center rounded-xl bg-signature-primary px-4 text-[13px] font-medium text-white shadow-glow transition-all hover:brightness-110"
        >
          View request
        </Link>
        <Link
          to="/app/tickets"
          className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-[13px] font-medium text-ink/70 transition-colors hover:border-slate-300 hover:text-ink"
        >
          Back to service requests
        </Link>
      </div>
    </Card>
  );
}