import { useCallback, useEffect, useMemo, useState } from "react";
import { Package, Pencil, Plus, Trash2 } from "lucide-react";
import Badge, { STATUS_TONES } from "@/components/kit/Badge";
import ConfirmDialog from "@/components/kit/ConfirmDialog";
import DataTable from "@/components/kit/DataTable";
import ErrorState from "@/components/kit/ErrorState";
import SearchInput from "@/components/kit/SearchInput";
import toast from "@/components/kit/toast";
import PageHeader from "@/components/layout/PageHeader";
import FictionalBadge from "@/components/distributor/products/FictionalBadge";
import ProductForm from "@/components/admin/products/ProductForm";
import { deleteProduct, listProducts } from "@/api/products";
import { unwrapError } from "@/api/client";

const iconButton =
  "flex size-8 items-center justify-center rounded-lg text-ink/40 transition-colors hover:bg-slate-100 hover:text-ink";

export default function Products() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [pending, setPending] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { items: rows } = await listProducts();
      setItems(rows);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const categories = useMemo(() => [...new Set(items.map((item) => item.category))], [items]);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return items;
    return items.filter((row) => `${row.name} ${row.sku} ${row.category}`.toLowerCase().includes(search));
  }, [items, query]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setFormOpen(true);
  };

  const confirmDelete = async () => {
    if (!pending) return;
    setDeleting(true);
    try {
      await deleteProduct(pending.id);
      toast.success("Product deleted", `${pending.name} was removed from the catalogue.`);
      setPending(null);
      refresh();
    } catch (err) {
      toast.error("Product not deleted", unwrapError(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: "name",
      header: "Product",
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate text-[12.5px] font-medium text-ink">{row.name}</p>
          <div className="mt-0.5 flex items-center gap-1.5">
            <span className="font-mono text-[10.5px] text-ink/45">{row.sku}</span>
            <FictionalBadge />
          </div>
        </div>
      ),
    },
    { key: "category", header: "Category", sortable: true },
    {
      key: "specs",
      header: "Specs",
      align: "right",
      sortable: true,
      sortValue: (row) => row.specs?.length || 0,
      render: (row) => (
        <span className="font-mono text-[11px] text-ink/55">{row.specs?.length || 0}</span>
      ),
    },
    {
      key: "manuals",
      header: "Manuals",
      align: "right",
      sortable: true,
      sortValue: (row) => row.manuals?.length || 0,
      render: (row) => (
        <span className="font-mono text-[11px] text-ink/55">{row.manuals?.length || 0}</span>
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
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <button type="button" onClick={() => openEdit(row)} aria-label={`Edit ${row.name}`} className={iconButton}>
            <Pencil className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setPending(row)}
            aria-label={`Delete ${row.name}`}
            className={`${iconButton} hover:bg-red-50 hover:text-danger`}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Catalogue"
        title="Products"
        icon={Package}
        description="The shared catalogue: specifications, manuals and the product names the assistant cites."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-signature-primary px-3.5 text-[13px] font-medium text-white shadow-glow transition-all hover:brightness-110"
          >
            <Plus className="size-4" aria-hidden="true" />
            Add product
          </button>
        }
      />

      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink/35">
          {items.length} products in the catalogue
        </p>
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by name, SKU or category…"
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
            title: "No products match this search",
            description: "Clear the search or add a new product to the catalogue.",
          }}
        />
      )}

      <ProductForm
        open={formOpen}
        product={editing}
        categories={categories}
        onOpenChange={setFormOpen}
        onSaved={refresh}
      />

      <ConfirmDialog
        open={Boolean(pending)}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title="Delete this product?"
        description={
          pending
            ? `${pending.name} will be removed from the catalogue. Existing tickets keep their product reference, but new requests can no longer select it.`
            : ""
        }
        confirmLabel="Delete product"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </>
  );
}