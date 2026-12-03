import { useRef, useState } from "react";
import { FileText, UploadCloud, X } from "lucide-react";
import Button from "@/components/kit/Button";
import ProgressBar from "@/components/kit/ProgressBar";
import { DOCUMENT_TYPES } from "@/lib/documentTypes";
import { formatSize } from "@/lib/format";
import { cn } from "@/lib/utils";

const ACCEPT = ".pdf,.jpg,.jpeg,.png";

export default function UploadCard({ file, onFile, docType, onDocType, onAnalyse, stage, progress }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  const accept = (incoming) => {
    const candidate = incoming?.[0];
    if (!candidate) return;
    if (!/\.(pdf|jpe?g|png)$/i.test(candidate.name)) {
      setError("Use a PDF, JPG or PNG file.");
      return;
    }
    if (candidate.size > 10 * 1024 * 1024) {
      setError("That file is larger than 10 MB.");
      return;
    }
    setError("");
    onFile(candidate);
  };

  const busy = stage === "uploading" || stage === "analysing";

  return (
    <div className="p-5">
      <div
        role="button"
        tabIndex={0}
        onClick={() => !busy && inputRef.current?.click()}
        onKeyDown={(event) => {
          if ((event.key === "Enter" || event.key === " ") && !busy) {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!busy) accept(event.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-9 text-center transition-all duration-200",
          dragging
            ? "scale-[1.01] border-aqua bg-aqua/10 ring-4 ring-aqua/15"
            : "border-slate-300 bg-slate-50/60 hover:border-brand/40 hover:bg-brand/5",
          busy && "pointer-events-none opacity-70"
        )}
      >
        <span className="mb-3 flex size-11 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          <UploadCloud className="size-5 text-brand" aria-hidden="true" />
        </span>
        <p className="text-[13px] font-medium text-ink">
          {dragging ? "Drop the document here" : "Drag a document here, or browse"}
        </p>
        <p className="mt-1 text-[11.5px] text-ink/45">PDF, JPG or PNG · maximum 10 MB</p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(event) => {
            accept(event.target.files);
            event.target.value = "";
          }}
        />
      </div>

      {error && <p className="mt-2 text-[11.5px] font-medium text-danger">{error}</p>}

      {file && (
        <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2">
          <FileText className="size-4 shrink-0 text-brand" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink/80">{file.name}</span>
          <span className="font-mono text-[10.5px] text-ink/35">{formatSize(Math.round(file.size / 1024))}</span>
          {!busy && (
            <button
              type="button"
              onClick={() => onFile(null)}
              aria-label={`Remove ${file.name}`}
              className="flex size-7 items-center justify-center rounded-md text-ink/35 transition-colors hover:bg-red-50 hover:text-danger"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      )}

      <label className="mt-4 block">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/60">Document type</span>
        <select
          value={docType}
          onChange={(event) => onDocType(event.target.value)}
          disabled={busy}
          className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[12.5px] text-ink focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15"
        >
          {DOCUMENT_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>

      <Button className="mt-4 w-full" onClick={onAnalyse} disabled={!file || busy} loading={busy}>
        Analyse document
      </Button>

      {stage === "uploading" && (
        <div className="mt-3">
          <ProgressBar value={progress} label="Uploading" showValue size="sm" />
        </div>
      )}
    </div>
  );
}