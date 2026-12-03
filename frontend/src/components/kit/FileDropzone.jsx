import { useRef, useState } from "react";
import { FileText, UploadCloud, X } from "lucide-react";
import { cn } from "@/lib/utils";
import toast from "@/components/kit/toast";

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FileDropzone({
  accept = ".pdf,.doc,.docx,.xlsx,.csv,.png,.jpg,.jpeg",
  multiple = true,
  maxSizeMb = 10,
  files,
  onFilesChange,
  label = "Drop files here or browse",
  hint = "PDF, DOCX, XLSX or images up to 10 MB",
  className,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [internal, setInternal] = useState([]);

  const current = files ?? internal;
  const setFiles = onFilesChange ?? setInternal;

  const addFiles = (incoming) => {
    const accepted = [];
    Array.from(incoming).forEach((file) => {
      if (file.size > maxSizeMb * 1024 * 1024) {
        toast.error("File too large", `${file.name} is over ${maxSizeMb} MB.`);
        return;
      }
      accepted.push(file);
    });
    if (!accepted.length) return;
    setFiles(multiple ? [...current, ...accepted] : accepted.slice(0, 1));
  };

  const removeAt = (index) => setFiles(current.filter((_, i) => i !== index));

  return (
    <div className={cn("space-y-2", className)}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          addFiles(event.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-8 text-center transition-all duration-200",
          dragging
            ? "border-aqua bg-aqua/5 ring-4 ring-aqua/10"
            : "border-slate-300 bg-slate-50/60 hover:border-brand/40 hover:bg-brand/5"
        )}
      >
        <span className="mb-2.5 flex size-10 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          <UploadCloud className="size-5 text-brand" aria-hidden="true" />
        </span>
        <p className="text-[13px] font-medium text-ink">{label}</p>
        <p className="mt-1 text-[11.5px] text-ink/45">{hint}</p>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </div>

      {current.length > 0 && (
        <ul className="space-y-1.5">
          {current.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2"
            >
              <FileText className="size-4 shrink-0 text-brand" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink/80">{file.name}</span>
              <span className="font-mono text-[10.5px] text-ink/35">{formatSize(file.size)}</span>
              <button
                type="button"
                onClick={() => removeAt(index)}
                aria-label={`Remove ${file.name}`}
                className="flex size-7 items-center justify-center rounded-md text-ink/35 transition-colors hover:bg-red-50 hover:text-danger"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}