import { RotateCcw } from "lucide-react";
import Badge from "@/components/kit/Badge";
import Button from "@/components/kit/Button";
import { formatDateTime } from "@/lib/format";

export default function ResultCard({ result, onReset }) {
  const complete = result.status === "complete";

  return (
    <div className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-heading text-[14px] font-semibold text-ink">{result.name}</p>
          <p className="mt-0.5 font-mono text-[10.5px] text-ink/40">
            {result.doc_type} · {formatDateTime(result.uploaded_at)}
          </p>
        </div>
        <Badge tone={complete ? "success" : "danger"} dot>
          {complete ? "Complete" : "Incomplete"}
        </Badge>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200/80">
        <table className="w-full text-left">
          <thead className="bg-slate-50/80">
            <tr>
              <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink/40">Field</th>
              <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink/40">
                Extracted value
              </th>
              <th className="px-3 py-2 text-right text-[10px] font-semibold uppercase tracking-[0.08em] text-ink/40">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.fields.map((field) => (
              <tr key={field.label}>
                <td className="px-3 py-2 text-[12px] text-ink/50">{field.label}</td>
                <td className="px-3 py-2 font-mono text-[11.5px] text-ink/80">{field.value}</td>
                <td className="px-3 py-2 text-right">
                  <Badge tone={field.found ? "success" : "danger"} className="text-[10px]">
                    {field.found ? "Found" : "Missing"}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={onReset}>
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Re-upload
        </Button>
        <p className="text-[11px] text-ink/40">
          {complete
            ? "Every required field was extracted."
            : "Missing fields will hold up the compliance review."}
        </p>
      </div>
    </div>
  );
}