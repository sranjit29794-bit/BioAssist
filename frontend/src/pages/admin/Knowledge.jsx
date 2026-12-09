import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Cpu,
  Download,
  FileStack,
  Film,
  Layers,
  Loader2,
  Package,
  Power,
  RefreshCw,
  Trash2,
} from "lucide-react";
import Badge from "@/components/kit/Badge";
import Button from "@/components/kit/Button";
import { Card } from "@/components/kit/Card";
import ConfirmDialog from "@/components/kit/ConfirmDialog";
import EmptyState from "@/components/kit/EmptyState";
import ErrorState from "@/components/kit/ErrorState";
import Modal from "@/components/kit/Modal";
import ProgressBar from "@/components/kit/ProgressBar";
import SearchInput from "@/components/kit/SearchInput";
import StatCard from "@/components/kit/StatCard";
import Tabs from "@/components/kit/Tabs";
import toast from "@/components/kit/toast";
import PageHeader from "@/components/layout/PageHeader";
import ManualUploadCard from "@/components/admin/knowledge/ManualUploadCard";
import ManualsTable from "@/components/admin/knowledge/ManualsTable";
import PipelineStatus from "@/components/admin/knowledge/PipelineStatus";
import {
  deleteManual,
  deleteProductVideo,
  downloadProtectedFile,
  listManuals,
  reindexManual,
  toggleManualStatus,
  uploadProductVideo,
} from "@/api/admin";
import { unwrapError } from "@/api/client";
import { listProducts } from "@/api/products";
import { formatDate } from "@/lib/format";

const ACTIVE_PIPELINE_STATUSES = new Set([
  "uploaded",
  "extracting",
  "chunking",
  "embedding",
  "indexing",
  "processing",
]);

export default function Knowledge() {
  const [manuals, setManuals] = useState([]);
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("grouped");
  const [query, setQuery] = useState("");
  const [productFilter, setProductFilter] = useState("");

  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [videoProduct, setVideoProduct] = useState(null);
  const [videoFile, setVideoFile] = useState(null);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const videoInputRef = useRef(null);

  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const [manRes, prodRes] = await Promise.all([listManuals(), listProducts()]);
      setManuals(manRes.items || []);
      setStats(manRes.stats || null);
      setProducts(prodRes.items || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const pipelineRunning = manuals.some((manual) =>
    ACTIVE_PIPELINE_STATUSES.has((manual.status || "").toLowerCase())
  );

  useEffect(() => {
    if (!pipelineRunning) return undefined;
    const id = setInterval(refresh, 3000);
    return () => clearInterval(id);
  }, [pipelineRunning, refresh]);

  const categories = useMemo(
    () => [...new Set(products.map((p) => p.category).filter(Boolean))],
    [products]
  );

  const computedStats = useMemo(() => {
    if (stats) return stats;
    const indexedDocs = manuals.filter((m) => m.status === "indexed");
    return {
      total_products: products.length,
      total_documents: manuals.length,
      indexed_documents: indexedDocs.length,
      indexed_chunks: indexedDocs.reduce((acc, m) => acc + (m.chunk_count || m.chunks || 0), 0),
      failed_documents: manuals.filter((m) => m.status === "failed").length,
      processing_documents: manuals.filter((m) =>
        ACTIVE_PIPELINE_STATUSES.has((m.status || "").toLowerCase())
      ).length,
    };
  }, [stats, manuals, products]);

  const filteredManuals = useMemo(() => {
    const q = query.trim().toLowerCase();
    return manuals.filter((manual) => {
      if (productFilter && manual.product_id !== productFilter) return false;
      if (!q) return true;
      return `${manual.title} ${manual.product_name} ${manual.product_sku} ${manual.document_type || ""} ${manual.version}`
        .toLowerCase()
        .includes(q);
    });
  }, [manuals, query, productFilter]);

  const productGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byProd = new Map();

    products.forEach((product) => {
      if (productFilter && product.id !== productFilter) return;
      byProd.set(product.id, { product, docs: [] });
    });

    filteredManuals.forEach((manual) => {
      if (!byProd.has(manual.product_id)) {
        byProd.set(manual.product_id, {
          product: {
            id: manual.product_id,
            name: manual.product_name,
            sku: manual.product_sku,
            category: "Catalogue",
            video: null,
          },
          docs: [],
        });
      }
      byProd.get(manual.product_id).docs.push(manual);
    });

    return [...byProd.values()].filter(({ product, docs }) => {
      if (!q) return docs.length > 0 || productFilter === product.id;
      const prodHit = `${product.name} ${product.sku || ""} ${product.category || ""} ${product.model_number || ""}`
        .toLowerCase()
        .includes(q);
      return prodHit || docs.length > 0;
    });
  }, [products, filteredManuals, query, productFilter]);

  const handleToggleActive = async (manual) => {
    const nextState = manual.is_active === false;
    try {
      await toggleManualStatus(manual.id, nextState);
      toast.success(
        nextState ? "Version activated" : "Version deactivated",
        `${manual.title} (${manual.version}) is now ${nextState ? "searchable" : "excluded from search"}.`
      );
      refresh();
    } catch (err) {
      toast.error("Status update failed", unwrapError(err));
    }
  };

  const handleReindex = async (manual) => {
    try {
      await reindexManual(manual.id);
      toast.success("Reindex started", `Re-processing ${manual.title} (${manual.version}).`);
      refresh();
    } catch (err) {
      toast.error("Reindex failed", unwrapError(err));
    }
  };

  const handleDownload = async (manual) => {
    if (!manual.url) return;
    try {
      await downloadProtectedFile(manual.url, manual.file_name);
    } catch (err) {
      toast.error("Download failed", unwrapError(err));
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteManual(toDelete.id);
      toast.success("Manual deleted", `${toDelete.title} (${toDelete.version}) and its vectors were removed.`);
      setToDelete(null);
      refresh();
    } catch (err) {
      toast.error("Manual not deleted", unwrapError(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleUploadVideo = async () => {
    if (!videoProduct || !videoFile) return;
    setVideoBusy(true);
    setVideoProgress(0);
    try {
      await uploadProductVideo({
        product_id: videoProduct.id,
        file: videoFile,
        onProgress: setVideoProgress,
      });
      toast.success("Product video saved", `Updated instructional video for ${videoProduct.name}.`);
      setVideoProduct(null);
      setVideoFile(null);
      refresh();
    } catch (err) {
      toast.error("Video upload failed", unwrapError(err));
    } finally {
      setVideoBusy(false);
      setVideoProgress(0);
    }
  };

  const handleRemoveVideo = async () => {
    if (!videoProduct?.video) return;
    setVideoBusy(true);
    try {
      await deleteProductVideo(videoProduct.id);
      toast.success("Product video removed", `Removed instructional video from ${videoProduct.name}.`);
      setVideoProduct(null);
      refresh();
    } catch (err) {
      toast.error("Could not remove video", unwrapError(err));
    } finally {
      setVideoBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Retrieval & Versioning"
        title="Knowledge base"
        icon={BookOpen}
        description="Upload product manuals first, create or update catalogue products with Gemini AI, manage document versions, and attach product videos."
      />

      {/* Live Knowledge Base Dashboard Stats */}
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total products" value={computedStats.total_products} icon={Package} />
        <StatCard label="Uploaded docs" value={computedStats.total_documents} icon={FileStack} />
        <StatCard label="Indexed docs" value={computedStats.indexed_documents} icon={CheckCircle2} />
        <StatCard label="Indexed chunks" value={computedStats.indexed_chunks} icon={Cpu} />
        <StatCard label="Processing" value={computedStats.processing_documents} icon={Loader2} />
        <StatCard label="Failed docs" value={computedStats.failed_documents} icon={AlertTriangle} />
      </div>

      <ManualUploadCard
        products={products}
        categories={categories}
        onUploaded={refresh}
      />

      {/* Filter & View Switch */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          id="kb-view-mode"
          value={viewMode}
          onChange={setViewMode}
          tabs={[
            { value: "grouped", label: "Product & version view", icon: Layers },
            { value: "table", label: "All documents table", icon: FileStack },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            aria-label="Filter by product"
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-[12.5px] text-ink focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15"
          >
            <option value="">All products ({products.length})</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku || p.id.slice(0, 6)} · {p.name}
              </option>
            ))}
          </select>

          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search products, versions or manuals…"
            className="w-full sm:w-64"
          />
        </div>
      </div>

      <div className="mt-4">
        {error ? (
          <ErrorState message={unwrapError(error)} onRetry={refresh} />
        ) : viewMode === "table" ? (
          <ManualsTable
            manuals={filteredManuals}
            loading={loading}
            onDelete={setToDelete}
            onToggleActive={handleToggleActive}
            onReindex={handleReindex}
            onDownload={handleDownload}
          />
        ) : loading ? (
          <Card className="p-6">
            <p className="text-[12.5px] text-ink/50">Loading product knowledge base…</p>
          </Card>
        ) : productGroups.length === 0 ? (
          <Card>
            <EmptyState
              variant="doc"
              title="No matching product manuals"
              description="Upload a manual above or clear the search filter."
            />
          </Card>
        ) : (
          <div className="space-y-4">
            {productGroups.map(({ product, docs }) => {
              const totalChunks = docs
                .filter((d) => d.status === "indexed" && d.is_active !== false)
                .reduce((acc, d) => acc + (d.chunk_count || d.chunks || 0), 0);

              return (
                <Card key={product.id} className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/50 px-5 py-3.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-[14.5px] font-semibold text-ink">
                          {product.name}
                        </h3>
                        {product.sku && (
                          <Badge tone="neutral" mono>
                            {product.sku}
                          </Badge>
                        )}
                        {product.category && (
                          <Badge tone="brand">{product.category}</Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11.5px] text-ink/50">
                        {docs.length} document version{docs.length === 1 ? "" : "s"} ·{" "}
                        {totalChunks.toLocaleString("en-US")} active indexed chunks
                        {product.video
                          ? ` · Video: ${product.video.original_filename}`
                          : " · No instructional video"}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setVideoProduct(product);
                          setVideoFile(null);
                        }}
                      >
                        <Film className="size-3.5" aria-hidden="true" />
                        {product.video ? "Manage video" : "Upload video"}
                      </Button>
                    </div>
                  </div>

                  {docs.length === 0 ? (
                    <div className="px-5 py-4 text-[12px] text-ink/45">
                      No manuals uploaded for this product yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {docs.map((manual) => (
                        <div
                          key={manual.id}
                          className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
                        >
                          <div className="min-w-[220px] flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-[13px] font-medium text-ink">{manual.title}</p>
                              <Badge tone="brand" mono>
                                {manual.version}
                              </Badge>
                              <Badge tone="neutral">{manual.document_type || "Operator Manual"}</Badge>
                              <Badge
                                tone={manual.is_active === false ? "neutral" : "success"}
                                dot
                              >
                                {manual.is_active === false ? "Inactive" : "Active"}
                              </Badge>
                            </div>
                            <p className="mt-1 font-mono text-[10.5px] text-ink/45">
                              {manual.file_name}
                              {manual.pages ? ` · ${manual.pages} pages` : ""}
                              {manual.chunks ? ` · ${manual.chunks} chunks` : ""}
                              {` · Uploaded ${formatDate(manual.uploaded_at)}`}
                              {manual.uploaded_by_name ? ` by ${manual.uploaded_by_name}` : ""}
                            </p>
                          </div>

                          <PipelineStatus manual={manual} />

                          <div className="flex items-center gap-1">
                            {manual.url && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDownload(manual)}
                                title="Download PDF"
                              >
                                <Download className="size-3.5" aria-hidden="true" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleActive(manual)}
                              title={manual.is_active === false ? "Activate version" : "Deactivate version"}
                            >
                              <Power className="size-3.5" aria-hidden="true" />
                              {manual.is_active === false ? "Activate" : "Deactivate"}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleReindex(manual)}
                              title="Reindex document"
                            >
                              <RefreshCw className="size-3.5" aria-hidden="true" />
                              Reindex
                            </Button>
                            <button
                              type="button"
                              onClick={() => setToDelete(manual)}
                              aria-label={`Delete ${manual.title}`}
                              className="flex size-8 items-center justify-center rounded-lg text-ink/35 transition-colors hover:bg-red-50 hover:text-danger"
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Product Video Management Modal */}
      <Modal
        open={Boolean(videoProduct)}
        onOpenChange={(open) => {
          if (!open) {
            setVideoProduct(null);
            setVideoFile(null);
          }
        }}
        title={videoProduct ? `Instructional video — ${videoProduct.name}` : "Product video"}
        description="Videos are scoped to the product (never to individual manual versions) and stored outside ChromaDB."
        footer={
          <>
            {videoProduct?.video && (
              <Button variant="danger" size="sm" loading={videoBusy} onClick={handleRemoveVideo}>
                Remove video
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              disabled={videoBusy}
              onClick={() => {
                setVideoProduct(null);
                setVideoFile(null);
              }}
            >
              Close
            </Button>
            <Button
              size="sm"
              loading={videoBusy}
              disabled={!videoFile}
              onClick={handleUploadVideo}
            >
              {videoProduct?.video ? "Replace video" : "Upload video"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {videoProduct?.video && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[12px]">
              <p className="font-medium text-ink">Current video: {videoProduct.video.original_filename}</p>
              <p className="mt-0.5 font-mono text-[10.5px] text-ink/50">
                {videoProduct.video.mime_type} · {(videoProduct.video.file_size / (1024 * 1024)).toFixed(2)} MB · Storage: {videoProduct.video.storage_backend}
              </p>
            </div>
          )}

          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-5 text-center">
            <Film className="mx-auto size-6 text-brand" aria-hidden="true" />
            <p className="mt-2 text-[12.5px] font-medium text-ink">
              {videoFile ? videoFile.name : "Select MP4, WebM, M4V, or MOV instructional video"}
            </p>
            <p className="mt-1 text-[11px] text-ink/45">Maximum file size 100 MB</p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => videoInputRef.current?.click()}
            >
              Choose video file
            </Button>
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
              className="hidden"
              onChange={(e) => {
                setVideoFile(e.target.files?.[0] || null);
                e.target.value = "";
              }}
            />
          </div>

          {videoProgress > 0 && <ProgressBar value={videoProgress} />}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
        title="Delete this document version?"
        description={
          toDelete
            ? `${toDelete.title} (${toDelete.version}) and its ChromaDB vectors will be deleted cleanly without affecting other products or versions.`
            : ""
        }
        confirmLabel="Delete manual"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </>
  );
}
