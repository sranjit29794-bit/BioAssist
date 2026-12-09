import { Download, FileText, Power, RefreshCw, Trash2 } from "lucide-react";
import Badge from "@/components/kit/Badge";
import EmptyState from "@/components/kit/EmptyState";
import Skeleton from "@/components/kit/Skeleton";
import PipelineStatus from "@/components/admin/knowledge/PipelineStatus";
import { formatDate } from "@/lib/format";

export default function ManualsTable({
  manuals = [],
  loading = false,
  onDelete,
  onToggleActive,
  onReindex,
  onDownload,
}) {
  const indexed = manuals.filter((manual) => manual.status === "indexed").length;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
        <div>
          <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">All document versions</h2>
          <p className="mt-1 text-[12px] text-ink/50">
            {indexed} of {manuals.length} indexed · auto-refreshes every 3 seconds while a job runs.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto border-t border-slate-100">
        <table className="w-full min-w-[940px] border-collapse text-left">
          <thead>
            <tr className="bg-slate-50/70 text-[10px] uppercase tracking-[0.09em] text-ink/40">
              <th scope="col" className="px-5 py-2.5 font-semibold">Document</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Product</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Type / Active</th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">Chunks</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Uploaded</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Status</th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading &&
              [0, 1, 2, 3].map((row) => (
                <tr key={`skeleton-${row}`} className="border-t border-slate-100">
                  <td className="px-5 py-3.5"><Skeleton className="h-4 w-52" /></td>
                  <td className="px-3 py-3.5"><Skeleton className="h-4 w-20" /></td>
                  <td className="px-3 py-3.5"><Skeleton className="h-4 w-24" /></td>
                  <td className="px-3 py-3.5"><Skeleton className="ml-auto h-4 w-10" /></td>
                  <td className="px-3 py-3.5"><Skeleton className="h-4 w-20" /></td>
                  <td className="px-3 py-3.5"><Skeleton className="h-6 w-40" /></td>
                  <td className="px-4 py-3.5" />
                </tr>
              ))}

            {!loading &&
              manuals.map((manual) => (
                <tr
                  key={manual.id}
                  className="border-t border-slate-100 align-middle transition-colors hover:bg-canvas/60"
                >
                  <td className="px-5 py-3">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                        <FileText className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-medium text-ink">{manual.title}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-ink/45">
                          <span className="rounded border border-slate-200 bg-slate-50 px-1 py-px">
                            {manual.version}
                          </span>
                          <span className="max-w-[180px] truncate">{manual.file_name}</span>
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-3">
                    <p className="max-w-[160px] truncate text-[12px] font-medium text-ink/80">
                      {manual.product_name}
                    </p>
                    <Badge mono tone="neutral" className="mt-0.5">
                      {manual.product_sku}
                    </Badge>
                  </td>

                  <td className="px-3 py-3">
                    <p className="text-[11.5px] text-ink/70">{manual.document_type || "Operator Manual"}</p>
                    <Badge
                      tone={manual.is_active === false ? "neutral" : "success"}
                      dot
                      className="mt-0.5"
                    >
                      {manual.is_active === false ? "Inactive" : "Active"}
                    </Badge>
                  </td>

                  <td className="px-3 py-3 text-right font-mono text-[11px] tabular text-ink/60">
                    {manual.chunks ? manual.chunks.toLocaleString("en-US") : "—"}
                  </td>

                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[10.5px] text-ink/45">
                    <p>{formatDate(manual.uploaded_at)}</p>
                    {manual.uploaded_by_name && (
                      <p className="text-[9.5px] text-ink/35">{manual.uploaded_by_name}</p>
                    )}
                  </td>

                  <td className="px-3 py-3">
                    <PipelineStatus manual={manual} />
                  </td>

                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {manual.url && onDownload && (
                        <button
                          type="button"
                          onClick={() => onDownload(manual)}
                          aria-label={`Download ${manual.title}`}
                          title="Download PDF"
                          className="flex size-8 items-center justify-center rounded-lg text-ink/40 transition-colors hover:bg-slate-100 hover:text-ink"
                        >
                          <Download className="size-3.5" aria-hidden="true" />
                        </button>
                      )}
                      {onToggleActive && (
                        <button
                          type="button"
                          onClick={() => onToggleActive(manual)}
                          aria-label={manual.is_active === false ? `Activate ${manual.title}` : `Deactivate ${manual.title}`}
                          title={manual.is_active === false ? "Activate version" : "Deactivate version"}
                          className="flex size-8 items-center justify-center rounded-lg text-ink/40 transition-colors hover:bg-brand/10 hover:text-brand"
                        >
                          <Power className="size-3.5" aria-hidden="true" />
                        </button>
                      )}
                      {onReindex && (
                        <button
                          type="button"
                          onClick={() => onReindex(manual)}
                          aria-label={`Reindex ${manual.title}`}
                          title="Reindex document"
                          className="flex size-8 items-center justify-center rounded-lg text-ink/40 transition-colors hover:bg-slate-100 hover:text-ink"
                        >
                          <RefreshCw className="size-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDelete(manual)}
                        aria-label={`Delete ${manual.title}`}
                        title="Delete document & vectors"
                        className="flex size-8 items-center justify-center rounded-lg text-ink/35 transition-colors hover:bg-red-50 hover:text-danger"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

            {!loading && manuals.length === 0 && (
              <tr>
                <td colSpan={7}>
                  <EmptyState
                    variant="doc"
                    title="No manuals uploaded yet"
                    description="Upload the first PDF above. Documents become searchable once indexed."
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
