import { FileText, Trash2 } from "lucide-react";
import Badge from "@/components/kit/Badge";
import EmptyState from "@/components/kit/EmptyState";
import Skeleton from "@/components/kit/Skeleton";
import PipelineStatus from "@/components/admin/knowledge/PipelineStatus";
import { formatDate } from "@/lib/format";

export default function ManualsTable({ manuals = [], loading = false, onDelete }) {
  const indexed = manuals.filter((manual) => manual.status === "indexed").length;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
        <div>
          <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">Manuals</h2>
          <p className="mt-1 text-[12px] text-ink/50">
            {indexed} of {manuals.length} indexed · polling every 3 seconds while a job is running.
          </p>
        </div>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink/30">GET /admin/knowledge</span>
      </div>

      <div className="overflow-x-auto border-t border-slate-100">
        <table className="w-full min-w-[860px] border-collapse text-left">
          <thead>
            <tr className="bg-slate-50/70 text-[10px] uppercase tracking-[0.09em] text-ink/40">
              <th scope="col" className="px-5 py-2.5 font-semibold">Manual</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Product</th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">Chunks</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Uploaded</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Status</th>
              <th scope="col" className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {loading &&
              [0, 1, 2, 3].map((row) => (
                <tr key={`skeleton-${row}`} className="border-t border-slate-100">
                  <td className="px-5 py-3.5">
                    <Skeleton className="h-4 w-52" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-4 w-14" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="ml-auto h-4 w-10" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-4 w-20" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-6 w-40" />
                  </td>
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
                        <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-ink/40">
                          <span className="rounded border border-slate-200 bg-slate-50 px-1 py-px">
                            {manual.version}
                          </span>
                          <span className="max-w-[190px] truncate">{manual.file_name}</span>
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-3">
                    <Badge mono tone="neutral">
                      {manual.product_sku}
                    </Badge>
                  </td>

                  <td className="px-3 py-3 text-right font-mono text-[11px] tabular text-ink/60">
                    {manual.chunks ? manual.chunks.toLocaleString("en-US") : "—"}
                  </td>

                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[10.5px] text-ink/45">
                    {formatDate(manual.uploaded_at)}
                  </td>

                  <td className="px-3 py-3">
                    <PipelineStatus manual={manual} />
                  </td>

                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDelete(manual)}
                      aria-label={`Delete ${manual.title}`}
                      className="flex size-8 items-center justify-center rounded-lg text-ink/35 transition-colors hover:bg-red-50 hover:text-danger"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}

            {!loading && manuals.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    variant="doc"
                    title="No manuals uploaded yet"
                    description="Upload the first PDF above. Nothing is citeable until the pipeline reports Indexed."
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