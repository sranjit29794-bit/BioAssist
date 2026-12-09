import { Download, FileText } from "lucide-react";
import Badge from "@/components/kit/Badge";
import toast from "@/components/kit/toast";
import { downloadProtectedFile } from "@/api/admin";
import { unwrapError } from "@/api/client";
import { formatDate } from "@/lib/format";

export default function ManualList({ manuals = [] }) {
  const handleDownload = async (manual) => {
    if (!manual.url) {
      toast.info("Unavailable", "No downloadable PDF file is stored for this seeded sample entry.");
      return;
    }
    try {
      await downloadProtectedFile(manual.url, `${manual.title}.pdf`);
    } catch (err) {
      toast.error("Download unavailable", unwrapError(err));
    }
  };

  return (
    <ul className="divide-y divide-slate-100">
      {manuals.length === 0 && (
        <li className="py-4 text-[12px] text-ink/45">No active indexed documents available yet.</li>
      )}
      {manuals.map((manual) => (
        <li key={manual.id} className="flex items-center gap-3 py-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
            <FileText className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-medium text-ink/85">{manual.title}</p>
            <p className="mt-0.5 font-mono text-[10px] text-ink/40">
              {manual.document_type ? `${manual.document_type} · ` : ""}
              {manual.pages} pages · updated {formatDate(manual.updated_at)}
            </p>
          </div>
          <Badge tone="brand" mono>
            {manual.version}
          </Badge>
          <button
            type="button"
            onClick={() => handleDownload(manual)}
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
