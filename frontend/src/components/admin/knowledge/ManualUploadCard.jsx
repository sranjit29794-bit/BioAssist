import { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import { Card } from "@/components/kit/Card";
import ProgressBar from "@/components/kit/ProgressBar";
import toast from "@/components/kit/toast";
import { uploadManual } from "@/api/admin";
import { unwrapError } from "@/api/client";
import { cn } from "@/lib/utils";

const fieldClass =
  "mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[12.5px] text-ink placeholder:text-ink/35 focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15";
const labelClass = "text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/60";

const sizeLabel = (bytes) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

export default function ManualUploadCard({ products = [], onUploaded }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [productId, setProductId] = useState("");
  const [title, setTitle] = useState("");
  const [version, setVersion] = useState("v1.0");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  const acceptFile = (next) => {
    if (!next) return;
    const isPdf = next.type === "application/pdf" || next.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      toast.error("PDF only", "Manuals must be uploaded as PDF files.");
      return;
    }
    if (next.size > 25 * 1024 * 1024) {
      toast.error("File too large", "Manuals must be under 25 MB.");
      return;
    }
    setFile(next);
    if (!title.trim()) {
      setTitle(next.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim());
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!file) {
      toast.error("Add a PDF", "Choose the manual you want to index.");
      return;
    }
    if (!productId) {
      toast.error("Pick a product", "Every manual is scoped to one product.");
      return;
    }
    if (!title.trim()) {
      toast.error("Add a title", "The title is what the assistant cites.");
      return;
    }

    setBusy(true);
    setProgress(0);
    try {
      await uploadManual({
        file,
        product_id: productId,
        title: title.trim(),
        version: version.trim(),
        onProgress: setProgress,
      });
      toast.success("Upload queued", "The pipeline runs automatically; indexing takes about 10 seconds.");
      setFile(null);
      setTitle("");
      setVersion("v1.0");
      onUploaded?.();
    } catch (error) {
      toast.error("Upload failed", unwrapError(error));
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">Upload a manual</h2>
          <p className="mt-1 text-[12px] text-ink/50">
            PDF only. Text is extracted, chunked and embedded automatically.
          </p>
        </div>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink/30">POST /admin/knowledge</span>
      </div>

      <form onSubmit={submit} className="grid gap-4 p-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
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
              acceptFile(event.dataTransfer.files?.[0]);
            }}
            className={cn(
              "flex h-full min-h-[158px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-6 text-center transition-all duration-200",
              dragging
                ? "border-aqua bg-aqua/5 ring-4 ring-aqua/10"
                : "border-slate-300 bg-slate-50/60 hover:border-brand/40 hover:bg-brand/5"
            )}
          >
            <span className="mb-2.5 flex size-10 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
              <UploadCloud className="size-5 text-brand" aria-hidden="true" />
            </span>
            {file ? (
              <>
                <p className="line-clamp-2 max-w-full text-[12.5px] font-medium text-ink">{file.name}</p>
                <p className="mt-1 font-mono text-[10.5px] text-ink/40">
                  {sizeLabel(file.size)} · click to replace
                </p>
              </>
            ) : (
              <>
                <p className="text-[12.5px] font-medium text-ink">Drop a manual PDF or browse</p>
                <p className="mt-1 text-[11px] text-ink/45">PDF up to 25 MB · text-based files index best</p>
              </>
            )}
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(event) => {
                acceptFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:col-span-7">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={labelClass}>Product</span>
              <select
                value={productId}
                onChange={(event) => setProductId(event.target.value)}
                className={fieldClass}
              >
                <option value="">Select a product…</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.sku} · {product.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className={labelClass}>Version</span>
              <input
                value={version}
                onChange={(event) => setVersion(event.target.value)}
                placeholder="v1.0"
                className={`${fieldClass} font-mono`}
              />
            </label>
          </div>

          <label className="block">
            <span className={labelClass}>Title</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="BA-480 User Manual"
              className={fieldClass}
            />
          </label>

          <div className="mt-auto flex items-center justify-between gap-3">
            <p className="text-[11px] leading-relaxed text-ink/40">
              Replacing a manual? Delete the old version first so citations never point at two editions.
            </p>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-signature-primary px-4 text-[13px] font-medium text-white shadow-glow transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <UploadCloud className="size-3.5" aria-hidden="true" />
              {busy ? "Uploading…" : "Upload and index"}
            </button>
          </div>

          {busy && <ProgressBar value={progress} label="Uploading manual" showValue size="sm" />}
        </div>
      </form>
    </Card>
  );
}