import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Ticket } from "lucide-react";
import Button from "@/components/kit/Button";
import ErrorState from "@/components/kit/ErrorState";
import toast from "@/components/kit/toast";
import PageHeader from "@/components/layout/PageHeader";
import TicketFilters from "@/components/admin/tickets/TicketFilters";
import TicketsTable from "@/components/admin/tickets/TicketsTable";
import { useAuth } from "@/context/AuthContext";
import { listTickets, updateTicket } from "@/api/tickets";
import { unwrapError } from "@/api/client";

export default function Tickets() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { items: rows } = await listTickets({ status, priority, category });
      setItems(rows);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [status, priority, category]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    setSelected([]);
  }, [status, priority, category]);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return items;
    return items.filter((row) =>
      `${row.id} ${row.subject} ${row.distributor_name} ${row.category}`.toLowerCase().includes(search)
    );
  }, [items, query]);

  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]));

  const toggleAll = () =>
    setSelected((prev) => (prev.length === filtered.length ? [] : filtered.map((row) => row.id)));

  const runBulk = async (patch, title, description) => {
    if (selected.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(selected.map((id) => updateTicket(id, patch)));
      toast.success(title, description);
      setSelected([]);
      await refresh();
    } catch (err) {
      toast.error("Bulk update failed", unwrapError(err));
    } finally {
      setBulkBusy(false);
    }
  };

  const resetFilters = () => {
    setStatus("all");
    setPriority("all");
    setCategory("all");
    setQuery("");
  };

  return (
    <>
      <PageHeader
        eyebrow="Service"
        title="Ticket queue"
        icon={Ticket}
        description="Every distributor request in one queue. Filter, select in bulk, or open a ticket to reply and move it."
      />

      <TicketFilters
        status={status}
        priority={priority}
        category={category}
        query={query}
        onStatus={setStatus}
        onPriority={setPriority}
        onCategory={setCategory}
        onQuery={setQuery}
        onReset={resetFilters}
      />

      {selected.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-brand/20 bg-brand/5 px-3 py-2">
          <span className="text-[12px] font-medium text-brand">{selected.length} selected</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={bulkBusy}
              onClick={() =>
                runBulk(
                  { assigned_to: user?.name || "Biorad support" },
                  "Tickets assigned",
                  `${selected.length} ticket(s) assigned to ${user?.name || "you"}.`
                )
              }
            >
              Assign to me
            </Button>
            <Button
              size="sm"
              variant="secondary"
              loading={bulkBusy}
              onClick={() =>
                runBulk({ status: "resolved" }, "Tickets resolved", `${selected.length} ticket(s) marked resolved.`)
              }
            >
              Mark resolved
            </Button>
            <button
              type="button"
              onClick={() => setSelected([])}
              className="text-[11.5px] font-medium text-ink/45 transition-colors hover:text-ink"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {error ? (
        <ErrorState message={unwrapError(error)} onRetry={refresh} />
      ) : (
        <TicketsTable
          tickets={filtered}
          loading={loading}
          selected={selected}
          onToggle={toggle}
          onToggleAll={toggleAll}
          onOpen={(ticketId) => navigate({ to: "/admin/tickets/$ticketId", params: { ticketId } })}
        />
      )}

      {!loading && filtered.length > 0 && (
        <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ink/30">
          {filtered.length} of {items.length} tickets shown · mock queue
        </p>
      )}
    </>
  );
}