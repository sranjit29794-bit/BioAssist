import { useEffect, useState } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Card } from "@/components/kit/Card";
import ErrorState from "@/components/kit/ErrorState";
import PageHeader from "@/components/layout/PageHeader";
import PriorityDot from "@/components/distributor/shared/PriorityDot";
import TicketStatusBadge from "@/components/distributor/shared/TicketStatusBadge";
import StatusTimeline from "@/components/distributor/tickets/StatusTimeline";
import TicketThread from "@/components/distributor/tickets/TicketThread";
import { getTicket } from "@/api/tickets";
import { unwrapError } from "@/api/client";
import { formatDateTime } from "@/lib/format";

export default function TicketDetail() {
  const { ticketId } = useParams({ from: "/_authed/app/tickets/$ticketId" });
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getTicket(ticketId)
      .then((result) => {
        if (!active) return;
        setTicket(result);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ticketId, reloadKey]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-32 animate-pulse rounded-lg bg-slate-200/50" />
        <div className="h-28 animate-pulse rounded-2xl bg-slate-200/40" />
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="h-72 animate-pulse rounded-2xl bg-slate-200/40 lg:col-span-8" />
          <div className="h-72 animate-pulse rounded-2xl bg-slate-200/40 lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState message={unwrapError(error)} onRetry={() => setReloadKey((key) => key + 1)} />;
  }

  if (!ticket) {
    return (
      <div className="rounded-2xl border border-slate-200/70 bg-white py-12 text-center shadow-card">
        <p className="font-heading text-[16px] font-semibold text-ink">Request not found</p>
        <p className="mt-1 text-[12.5px] text-ink/50">It may have been closed and archived.</p>
        <Link to="/app/tickets" className="mt-4 inline-block text-[12.5px] font-medium text-brand hover:underline">
          Back to service requests
        </Link>
      </div>
    );
  }

  return (
    <>
      <Link
        to="/app/tickets"
        className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-ink/45 transition-colors hover:text-brand"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        All service requests
      </Link>

      <PageHeader
        eyebrow={ticket.id}
        title={ticket.subject}
        description={`Raised ${formatDateTime(ticket.created_at)} · ${ticket.product_name} · ${ticket.category}`}
        actions={
          <div className="flex items-center gap-2">
            <PriorityDot priority={ticket.priority} />
            <TicketStatusBadge status={ticket.status} />
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
            <h2 className="font-heading text-[14px] font-semibold text-ink">Conversation</h2>
            <span className="font-mono text-[10.5px] text-ink/35">
              {ticket.thread?.length || 0} messages
            </span>
          </div>
          <div className="p-5">
            <TicketThread messages={ticket.thread} />
          </div>
        </Card>

        <div className="space-y-4 lg:col-span-4">
          <Card className="p-5">
            <h2 className="font-heading text-[14px] font-semibold text-ink">Status</h2>
            <div className="mt-3">
              <StatusTimeline ticket={ticket} />
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-heading text-[14px] font-semibold text-ink">Details</h2>
            <dl className="mt-2 divide-y divide-slate-100">
              {[
                { label: "Ticket", value: ticket.id, mono: true },
                { label: "Product", value: ticket.product_name },
                { label: "Category", value: ticket.category },
                { label: "Priority", value: ticket.priority },
                { label: "Assigned to", value: ticket.assigned_to || "Not assigned yet" },
                { label: "Last update", value: formatDateTime(ticket.updated_at) },
              ].map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-3 py-2">
                  <dt className="text-[11.5px] text-ink/45">{row.label}</dt>
                  <dd
                    className={
                      row.mono
                        ? "font-mono text-[11.5px] font-medium text-ink/80"
                        : "text-right text-[12px] font-medium capitalize text-ink/80"
                    }
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}