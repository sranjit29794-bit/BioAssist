import Badge from "@/components/kit/Badge";
import EmptyState from "@/components/kit/EmptyState";
import { formatDate } from "@/lib/format";

function statusMeta(document) {
  if (document.status === "complete") {
    return { tone: "success", label: "Verified" };
  }
  if (document.status === "rejected" || document.reason === "wrong_document") {
    return { tone: "danger", label: "Wrong document" };
  }
  return { tone: "warning", label: "Rejected: missing fields" };
}

export default function HistoryTable({ documents = [] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-left">
        <thead className="border-b border-slate-100 bg-slate-50/60">
          <tr>
            {["Document", "Type", "Uploaded", "Fields", "Status"].map((heading) => (
              <th
                key={heading}
                className="px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink/40"
              >
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {documents.length === 0 && (
            <tr>
              <td colSpan={5}>
                <EmptyState
                  variant="doc"
                  title="No documents uploaded yet"
                  description="Upload a compliance document above and its extracted fields will appear here."
                />
              </td>
            </tr>
          )}

          {documents.map((document) => {
            const found = (document.fields || []).filter((field) => field.found).length;
            const total = (document.fields || []).length;
            const badge = statusMeta(document);
            return (
              <tr key={document.id} className="transition-colors hover:bg-slate-50/60">
                <td className="px-5 py-3">
                  <p className="text-[12.5px] font-medium text-ink/85">{document.name}</p>
                  {document.message && document.status !== "complete" && (
                    <p className="mt-0.5 text-[11px] text-ink/45">{document.message}</p>
                  )}
                </td>
                <td className="px-5 py-3 text-[12px] text-ink/50">{document.doc_type}</td>
                <td className="px-5 py-3 font-mono text-[11px] text-ink/40">{formatDate(document.uploaded_at)}</td>
                <td className="px-5 py-3 font-mono text-[11px] text-ink/50">
                  {found}/{total}
                </td>
                <td className="px-5 py-3">
                  <Badge tone={badge.tone} dot>
                    {badge.label}
                  </Badge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
