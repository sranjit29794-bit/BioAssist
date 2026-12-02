import { useCallback, useEffect, useState } from "react";
import { BookOpen, Info } from "lucide-react";
import ConfirmDialog from "@/components/kit/ConfirmDialog";
import ErrorState from "@/components/kit/ErrorState";
import toast from "@/components/kit/toast";
import PageHeader from "@/components/layout/PageHeader";
import ManualUploadCard from "@/components/admin/knowledge/ManualUploadCard";
import ManualsTable from "@/components/admin/knowledge/ManualsTable";
import { deleteManual, listManuals } from "@/api/admin";
import { unwrapError } from "@/api/client";
import { listProducts } from "@/api/products";

export default function Knowledge() {
  const [manuals, setManuals] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const { items } = await listManuals();
      setManuals(items);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    listProducts()
      .then((result) => setProducts(result.items))
      .catch(() => setProducts([]));
  }, [refresh]);

  const pipelineRunning = manuals.some(
    (manual) => manual.status === "processing" || manual.status === "uploaded"
  );

  useEffect(() => {
    if (!pipelineRunning) return undefined;
    const id = setInterval(refresh, 3000);
    return () => clearInterval(id);
  }, [pipelineRunning, refresh]);

  const indexed = manuals.filter((manual) => manual.status === "indexed").length;

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteManual(toDelete.id);
      toast.success("Manual deleted", `${toDelete.title} is no longer citeable.`);
      setToDelete(null);
      refresh();
    } catch (err) {
      toast.error("Manual not deleted", unwrapError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Retrieval"
        title="Knowledge base"
        icon={BookOpen}
        description="The approved source of truth behind every AI answer. Manuals are versioned per product and cited by page."
      />

      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-brand/20 bg-brand/5 px-4 py-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand shadow-sm ring-1 ring-brand/10">
          <Info className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[12.5px] font-medium text-ink">
            Manuals only become searchable by the AI once the status is Indexed.
          </p>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink/50">
            {loading
              ? "Checking index status…"
              : `${indexed} of ${manuals.length} manuals are indexed and citeable right now.`}
          </p>
        </div>
      </div>

      <ManualUploadCard products={products} onUploaded={refresh} />

      <div className="mt-4">
        {error ? (
          <ErrorState message={unwrapError(error)} onRetry={refresh} />
        ) : (
          <ManualsTable manuals={manuals} loading={loading} onDelete={setToDelete} />
        )}
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
        title="Delete this manual?"
        description={
          toDelete
            ? `${toDelete.title} will be removed from the vector index. Answers that cited it will stop being generated, and the file cannot be recovered here.`
            : ""
        }
        confirmLabel="Delete manual"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </>
  );
}