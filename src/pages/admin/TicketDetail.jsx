import { useEffect, useState } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Card } from "@/components/kit/Card";
import ErrorState from "@/components/kit/ErrorState";
import PageHeader from "@/components/layout/PageHeader";
import PriorityDot from "@/components/distributor/shared/PriorityDot";
import TicketStatusBadge from "@/components/distributor/shared/TicketStatusBadge";
import StatusTimeline from "@/components/distributor/tickets/StatusTimeline";
import TicketThread from "@/components/distributor/tickets/TicketThread";
import ReplyComposer from "@/components/admin/tickets/ReplyComposer";
import TicketControls from "@/components/admin/tickets/TicketControls";
import toast from "@/components/kit/toast";
import { useAuth } from "@/context/AuthContext";
import { addSupportReply, getTicket, updateTicket } from "@/api/tickets";
import { listTeam } from "@/api/admin";
import { unwrapError } from "@/api/client";
import { formatDateTime } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/ticketOptions";

export default function TicketDetail() {
  const { ticketId } = useParams({ from: "/_authed/admin/tickets/$ticketId" });
  const { user } = useAuth();

  const [ticket, setTicket] = useState(null);
  const [team, setTeam] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([getTicket(ticketId), listTeam()])
      .then(([result, teamResult]) => {
        if (!active) return;
        setTicket(result);
        setTeam(teamResult.items);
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

  const changeStatus = async (status) => {
    if (!ticket || status === ticket.status || saving) return;
    setSaving(true);
    try {
      const updated = await updateTicket(ticket.id, { status });
      setTicket(updated);
      toast.success("Status updated", `Ticket moved to ${STATUS_LABELS[status] || status}.`);
    } catch (err) {
      toast.error("Status not changed", unwrapError(err));
    } finally {
      setSaving(false);
    }
  };

  const changeAssignee = async (value) => {
    if (!ticket || saving || (ticket.assigned_to || "") === value) return;
    setSaving(true);
    try {
      const updated = await updateTicket(ticket.id, { assigned_to: value });
      setTicket(updated);
      toast.success("Owner updated", value ? `Assigned to ${value}.` : "Ticket is now unassigned.");
    } catch (err) {
      toast.error("Owner not changed", unwrapError(err));
    } finally {
      setSaving(false);
    }
  };

  const sendReply = async (body) => {
    try {
      const updated = await addSupportReply(ticket.id, body, user?.name || "Biorad support");
      setTicket(updated);
      toast.success("Reply sent", "The distributor can see it in their thread.");
    } catch (err) {
      toast.error("Reply not sent", unwrapError(err));
      throw err;
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-32 animate-pulse rounded-lg bg-slate-200/50" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/40" />
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-2xl bg-slate-200/40 lg:col-span-8" />
          <div className="h-80 animate-pulse rounded-2xl bg-slate-200/40 lg:col-span-4" />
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
        <p className="font-heading text-[16px] font-semibold text-ink">Ticket not found</p>
        <p className="mt-1 text-[12.5px] text-ink/50">It may have been deleted or archived.</p>
        <Link to="/admin/tickets" className="mt-4 inline-block text-[12.5px] font-medium text-brand hover:underline">
          Back to the queue
        </Link>
      </div>
    );
  }

  const details = [
    { label: "Ticket", value: ticket.id, mono: true },
    { label: "Distributor", value: ticket.distributor_name },
    { label: "Product", value: ticket.product_name },
    { label: "Category", value: ticket.category },
    { label: "Created", value: formatDateTime(ticket.created_at) },
    { label: "Last update", value: formatDateTime(ticket.updated_at) },
  ];

  return (
    <>
      <Link
        to="/admin/tickets"
        className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-ink/45 transition-colors hover:text-brand"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        Ticket queue
      </Link>

      <PageHeader
        eyebrow={ticket.id}
        title={ticket.subject}
        description={`${ticket.distributor_name} · ${ticket.product_name} · raised ${formatDateTime(ticket.created_at)}`}
        actions={
          <div className="flex items-center gap-2">
            <PriorityDot priority={ticket.priority} />
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={ticket.status}
                initial={{ opacity: 0, scale: 0.9, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 4 }}
                transition={{ duration: 0.2 }}
              >
                <TicketStatusBadge status={ticket.status} />
              </motion.div>
            </AnimatePresence>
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
          <ReplyComposer author={user?.name || "Biorad support"} onSend={sendReply} />
        </Card>

        <div className="space-y-4 lg:col-span-4">
          <TicketControls
            ticket={ticket}
            team={team}
            saving={saving}
            onStatus={changeStatus}
            onAssign={changeAssignee}
          />

          <Card className="p-5">
            <h2 className="font-heading text-[14px] font-semibold text-ink">History</h2>
            <div className="mt-3">
              <StatusTimeline ticket={ticket} />
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-heading text-[14px] font-semibold text-ink">Details</h2>
            <dl className="mt-2 divide-y divide-slate-100">
              {details.map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-3 py-2">
                  <dt className="text-[11.5px] text-ink/45">{row.label}</dt>
                  <dd
                    className={
                      row.mono
                        ? "font-mono text-[11.5px] font-medium text-ink/80"
                        : "text-right text-[12px] font-medium text-ink/80"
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