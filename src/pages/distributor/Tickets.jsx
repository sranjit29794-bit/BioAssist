import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, Ticket } from "lucide-react";
import EmptyState from "@/components/kit/EmptyState";
import ErrorState from "@/components/kit/ErrorState";
import SearchInput from "@/components/kit/SearchInput";
import Tabs from "@/components/kit/Tabs";
import PageHeader from "@/components/layout/PageHeader";
import TicketRow from "@/components/distributor/tickets/TicketRow";
import { listTickets } from "@/api/tickets";
import { unwrapError } from "@/api/client";

const TABS = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "resolved", label: "Resolved" },
];

export default function Tickets() {
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    listTickets({ status })
      .then((result) => {
        if (!active) return;
        setTickets(result.items);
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
  }, [status, reloadKey]);

  const filtered = tickets.filter((ticket) => {
    const search = query.trim().toLowerCase();
    if (!search) return true;
    return `${ticket.id} ${ticket.subject} ${ticket.product_name} ${ticket.category}`.toLowerCase().includes(search);
  });

  return (
    <>
      <PageHeader
        eyebrow="Service"
        title="Service requests"
        icon={Ticket}
        description="Raise a request and follow it to closure. Every thread carries your notes, the engineer's updates and the final resolution."
        actions={
          <Link
            to="/app/tickets/new"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-signature-primary px-3.5 text-[13px] font-medium text-white shadow-glow transition-all hover:brightness-110"
          >
            <Plus className="size-4" aria-hidden="true" />
            New request
          </Link>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs tabs={TABS} value={status} onChange={setStatus} id="ticket-status" />
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by ticket, subject or product…"
          className="w-full sm:max-w-xs"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-card">
        {error ? (
          <div className="p-4">
            <ErrorState message={unwrapError(error)} onRetry={() => setReloadKey((key) => key + 1)} />
          </div>
        ) : loading ? (
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex items-center gap-3 px-5 py-4">
                <div className="h-3 w-16 animate-pulse rounded bg-slate-200/60" />
                <div className="h-3 flex-1 animate-pulse rounded bg-slate-200/40" />
                <div className="h-5 w-20 animate-pulse rounded-full bg-slate-200/50" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-10">
            <EmptyState
              variant="search"
              title="No requests match this view"
              description="Try another status tab, clear the search, or raise a new service request."
            />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((ticket) => (
              <TicketRow key={ticket.id} ticket={ticket} />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}