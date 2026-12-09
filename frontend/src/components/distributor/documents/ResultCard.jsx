import { AlertTriangle, CheckCircle2, RotateCcw, ShieldX } from "lucide-react";
import Badge from "@/components/kit/Badge";
import Button from "@/components/kit/Button";
import { formatDateTime } from "@/lib/format";

export default function ResultCard({ result, onReset }) {
  const isWrongDoc = result.status === "rejected" || result.reason === "wrong_document";
  const isComplete = result.status === "complete";
  const isMissingFields = !isComplete && !isWrongDoc;

  const badgeTone = isComplete ? "success" : isMissingFields ? "warning" : "danger";
  const badgeLabel = isComplete
    ? "Verified"
    : isWrongDoc
      ? "Wrong document"
      : "Rejected: missing fields";

  const missingNames = result.fields?.filter((f) => !f.found).map((f) => f.label) || [];
  const completedSteps = result.onboarding?.completed_steps || [];

  return (
    <div className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-heading text-[14px] font-semibold text-ink">{result.name}</p>
          <p className="mt-0.5 font-mono text-[10.5px] text-ink/40">
            {result.doc_type} · {formatDateTime(result.uploaded_at)}
          </p>
        </div>
        <Badge tone={badgeTone} dot>
          {badgeLabel}
        </Badge>
      </div>

      {/* State Banner */}
      {isComplete && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <div className="text-[12px] text-emerald-900">
            <p className="font-medium">Document verified. Every required field was extracted.</p>
            {completedSteps.length > 0 && (
              <p className="mt-0.5 text-[11.5px] text-emerald-800">
                Onboarding step completed: {completedSteps[completedSteps.length - 1]} ({result.onboarding?.progress_percent ?? 0}% total)
              </p>
            )}
          </div>
        </div>
      )}

      {isWrongDoc && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2.5">
          <ShieldX className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
          <div className="text-[12px] text-red-900">
            <p className="font-medium">Wrong document uploaded</p>
            <p className="mt-0.5 text-[11.5px] text-red-800">
              {result.message || `This does not match the selected ${result.doc_type} category.`}
            </p>
          </div>
        </div>
      )}

      {isMissingFields && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="min-w-0 flex-1 text-[12px] text-amber-950">
              <p className="font-medium">
                {result.message || "Please upload a corrected document."}
              </p>
              {missingNames.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {missingNames.map((label) => (
                    <Badge key={label} tone="danger" className="text-[10px]">
                      Missing: {label}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {!isWrongDoc && (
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
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={onReset}>
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Re-upload
        </Button>
        <p className="text-[11px] text-ink/45">
          {isComplete
            ? "Your onboarding checklist has been updated."
            : "Please upload a corrected document to complete the onboarding step."}
        </p>
      </div>
    </div>
  );
}
