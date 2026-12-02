import Badge from "@/components/kit/Badge";
import EmptyState from "@/components/kit/EmptyState";
import { formatDate } from "@/lib/format";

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
            const found = document.fields.filter((field) => field.found).length;
            return (
              <tr key={document.id} className="transition-colors hover:bg-slate-50/60">
                <td className="px-5 py-3 text-[12.5px] font-medium text-ink/85">{document.name}</td>
                <td className="px-5 py-3 text-[12px] text-ink/50">{document.doc_type}</td>
                <td className="px-5 py-3 font-mono text-[11px] text-ink/40">{formatDate(document.uploaded_at)}</td>
                <td className="px-5 py-3 font-mono text-[11px] text-ink/50">
                  {found}/{document.fields.length}
                </td>
                <td className="px-5 py-3">
                  <Badge tone={document.status === "complete" ? "success" : "danger"} dot>
                    {document.status === "complete" ? "Complete" : "Incomplete"}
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