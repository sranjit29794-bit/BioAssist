import { Download, FileText } from "lucide-react";
import Badge from "@/components/kit/Badge";
import toast from "@/components/kit/toast";
import { formatDate } from "@/lib/format";

export default function ManualList({ manuals = [] }) {
  return (
    <ul className="divide-y divide-slate-100">
      {manuals.map((manual) => (
        <li key={manual.id} className="flex items-center gap-3 py-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
            <FileText className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-medium text-ink/85">{manual.title}</p>
            <p className="mt-0.5 font-mono text-[10px] text-ink/35">
              {manual.pages} pages · updated {formatDate(manual.updated_at)}
            </p>
          </div>
          <Badge tone="brand" mono>
            {manual.version}
          </Badge>
          <button
            type="button"
            onClick={() => toast.info("Sample document", "Manuals are not downloadable in this prototype.")}
            aria-label={`Download ${manual.title}`}
            className="flex size-7 items-center justify-center rounded-lg text-ink/35 transition-colors hover:bg-slate-100 hover:text-ink"
          >
            <Download className="size-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}