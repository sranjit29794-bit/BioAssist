import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, KeyRound, Pencil, Plus, Power, Users } from "lucide-react";
import Avatar from "@/components/kit/Avatar";
import Badge, { STATUS_TONES } from "@/components/kit/Badge";
import Button from "@/components/kit/Button";
import ConfirmDialog from "@/components/kit/ConfirmDialog";
import DataTable from "@/components/kit/DataTable";
import ErrorState from "@/components/kit/ErrorState";
import Modal from "@/components/kit/Modal";
import ProgressBar from "@/components/kit/ProgressBar";
import SearchInput from "@/components/kit/SearchInput";
import Tabs from "@/components/kit/Tabs";
import toast from "@/components/kit/toast";
import PageHeader from "@/components/layout/PageHeader";
import DistributorForm from "@/components/admin/distributors/DistributorForm";
import { listDistributors, resetDistributorPassword, updateDistributor } from "@/api/admin";
import { unwrapError } from "@/api/client";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const TABS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const iconButton =
  "flex size-8 items-center justify-center rounded-lg text-ink/40 transition-colors hover:bg-slate-100 hover:text-ink";

export default function Distributors() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [pending, setPending] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [tempCredential, setTempCredential] = useState(null);
  const [resettingId, setResettingId] = useState(null);
  const [copied, setCopied] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { items: rows } = await listDistributors({ status });
      setItems(rows);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return items;
    return items.filter((row) =>
      `${row.name} ${row.email} ${row.company} ${row.city}`.toLowerCase().includes(search)
    );
  }, [items, query]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setFormOpen(true);
  };

  const handleResetPassword = async (row) => {
    setResettingId(row.id);
    setCopied(false);
    try {
      const { temporary_password } = await resetDistributorPassword(row.id);
      setTempCredential({ name: row.name, email: row.email, company: row.company, temporary_password });
    } catch (err) {
      toast.error("Could not reset password", unwrapError(err));
    } finally {
      setResettingId(null);
    }
  };

  const copyTempPassword = async () => {
    if (!tempCredential?.temporary_password) return;
    try {
      await navigator.clipboard.writeText(tempCredential.temporary_password);
      setCopied(true);
      toast.success("Copied", "Temporary password copied to clipboard.");
    } catch {
      toast.info("Copy unavailable", "Select and copy the temporary password manually.");
    }
  };

  const confirmToggle = async () => {
    if (!pending) return;
    const next = pending.status === "active" ? "inactive" : "active";
    setToggling(true);
    try {
      await updateDistributor(pending.id, { status: next });
      const label = pending.company?.trim() || pending.email;
      toast.success(
        next === "active" ? "Distributor activated" : "Distributor deactivated",
        `${label} is now ${next}.`
      );
      setPending(null);
      refresh();
    } catch (err) {
      toast.error("Status not changed", unwrapError(err));
    } finally {
      setToggling(false);
    }
  };

  const columns = [
    {
      key: "name",
      header: "Distributor",
      sortable: true,
      render: (row) => {
        const pendingSetup = Boolean(row.must_change_password) || !row.company?.trim();
        const displayName = pendingSetup ? row.email : row.name;
        return (
          <div className="flex items-center gap-2.5">
            <Avatar name={displayName} size="sm" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="truncate text-[12.5px] font-medium text-ink">{displayName}</p>
                {pendingSetup && <Badge tone="warning">Pending setup</Badge>}
              </div>
              <p className="truncate text-[11px] text-ink/45">{row.email}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: "company",
      header: "Company",
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-[12.5px] text-ink/80">{row.company?.trim() ? row.company : "-"}</p>
          <p className="truncate text-[11px] text-ink/40">{row.city?.trim() ? row.city : "-"}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={STATUS_TONES[row.status] || "neutral"} dot>
          {row.status}
        </Badge>
      ),
    },
    {
      key: "onboarding_percent",
      header: "Onboarding",
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-2">
          <div className="w-16">
            <ProgressBar value={row.onboarding_percent} size="sm" />
          </div>
          <span className="font-mono text-[10.5px] tabular text-ink/45">{row.onboarding_percent}%</span>
        </div>
      ),
    },
    {
      key: "joined_at",
      header: "Joined",
      sortable: true,
      mono: true,
      render: (row) => <span className="text-[11px] text-ink/50">{formatDate(row.joined_at)}</span>,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => handleResetPassword(row)}
            disabled={resettingId === row.id}
            aria-label={`Reset password for ${row.name}`}
            title="Reset password"
            className={cn(iconButton, resettingId === row.id && "opacity-50")}
          >
            <KeyRound className="size-3.5" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => openEdit(row)} aria-label={`Edit ${row.name}`} className={iconButton}>
            <Pencil className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setPending(row)}
            aria-label={row.status === "active" ? `Deactivate ${row.company}` : `Activate ${row.company}`}
            className={cn(
              iconButton,
              row.status === "active" ? "hover:bg-red-50 hover:text-danger" : "hover:bg-emerald-50 hover:text-emerald-700"
            )}
          >
            <Power className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Accounts"
        title="Distributors"
        icon={Users}
        description="Every distributor account, its onboarding progress and whether it can currently sign in."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-signature-primary px-3.5 text-[13px] font-medium text-white shadow-glow transition-all hover:brightness-110"
          >
            <Plus className="size-4" aria-hidden="true" />
            Add distributor
          </button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs tabs={TABS} value={status} onChange={setStatus} id="distributor-status" />
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search name, email or company…"
          className="w-full sm:max-w-xs"
        />
      </div>

      {error ? (
        <ErrorState message={unwrapError(error)} onRetry={refresh} />
      ) : (
        <DataTable
          columns={columns}
          rows={filtered}
          loading={loading}
          empty={{
            title: "No distributors match this view",
            description: "Try another status filter or clear the search to see every account.",
          }}
        />
      )}

      <DistributorForm
        open={formOpen}
        distributor={editing}
        onOpenChange={setFormOpen}
        onSaved={(created) => {
          refresh();
          if (created?.temporary_password) {
            setCopied(false);
            setTempCredential({
              name: created.distributor?.name,
              email: created.distributor?.email,
              company: created.distributor?.company,
              temporary_password: created.temporary_password,
            });
          }
        }}
      />

      <Modal
        open={Boolean(tempCredential)}
        onOpenChange={(open) => {
          if (!open) {
            setTempCredential(null);
            setCopied(false);
          }
        }}
        title="Temporary password"
        description={
          tempCredential
            ? tempCredential.company?.trim()
              ? `Credentials for ${tempCredential.name} (${tempCredential.email})`
              : `Credentials for ${tempCredential.email}`
            : ""
        }
        size="sm"
        footer={
          <Button
            size="sm"
            onClick={() => {
              setTempCredential(null);
              setCopied(false);
            }}
          >
            Done
          </Button>
        }
      >
        {tempCredential && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-canvas px-3 py-2.5">
              <code className="font-mono text-[14px] font-semibold tracking-wide text-ink">
                {tempCredential.temporary_password}
              </code>
              <Button type="button" variant="secondary" size="sm" onClick={copyTempPassword}>
                {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <p className="text-[12.5px] leading-relaxed text-ink/60">
              Share this with the distributor. It will not be shown again.
            </p>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(pending)}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={pending?.status === "active" ? "Deactivate distributor?" : "Activate distributor?"}
        description={
          pending
            ? pending.status === "active"
              ? `${pending.company?.trim() || pending.email} will lose access to the distributor portal and its open requests stay in the queue.`
              : `${pending.company?.trim() || pending.email} will regain access to the distributor portal and can continue onboarding.`
            : ""
        }
        confirmLabel={pending?.status === "active" ? "Deactivate" : "Activate"}
        tone={pending?.status === "active" ? "danger" : "primary"}
        loading={toggling}
        onConfirm={confirmToggle}
      />
    </>
  );
}