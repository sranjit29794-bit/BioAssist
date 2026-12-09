import { useMemo, useRef, useState } from "react";
import { Film, FolderPlus, Layers, Search, Sparkles, UploadCloud, X } from "lucide-react";
import Button from "@/components/kit/Button";
import { Card } from "@/components/kit/Card";
import ProgressBar from "@/components/kit/ProgressBar";
import Tabs from "@/components/kit/Tabs";
import toast from "@/components/kit/toast";
import SpecsEditor from "@/components/admin/products/SpecsEditor";
import { extractProductFromManual, uploadManual, uploadProductVideo } from "@/api/admin";
import { createProduct, updateProduct } from "@/api/products";
import { unwrapError } from "@/api/client";
import { cn } from "@/lib/utils";

const fieldClass =
  "mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[12.5px] text-ink placeholder:text-ink/35 focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15";
const labelClass = "text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/60";

const DOC_TYPES = [
  "Operator Manual",
  "Installation Supplement",
  "Troubleshooting Guide",
  "Service Manual",
  "Quick Reference Guide",
];

const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v)$/i;

const sizeLabel = (bytes) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

const emptyProductForm = () => ({
  name: "",
  model_number: "",
  manufacturer: "",
  sku: "",
  category: "",
  description: "",
});

export default function ManualUploadCard({ products = [], categories = [], onUploaded }) {
  const inputRef = useRef(null);
  const videoInputRef = useRef(null);

  const [mode, setMode] = useState("create");
  const [file, setFile] = useState(null);
  const [videoFile, setVideoFile] = useState(null);
  const [dragging, setDragging] = useState(false);

  const [title, setTitle] = useState("");
  const [documentType, setDocumentType] = useState("Operator Manual");
  const [version, setVersion] = useState("v1.0");

  // Option 1: New product form (Gemini extracted + admin editable)
  const [extracting, setExtracting] = useState(false);
  const [extractedOnce, setExtractedOnce] = useState(false);
  const [suggestedCategories, setSuggestedCategories] = useState([]);
  const [newProduct, setNewProduct] = useState(emptyProductForm);
  const [newSpecs, setNewSpecs] = useState([{ label: "", value: "" }]);

  // Option 2: Existing product selection
  const [productQuery, setProductQuery] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [editExistingProduct, setEditExistingProduct] = useState(false);
  const [existingPatch, setExistingPatch] = useState(emptyProductForm);

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [videoProgress, setVideoProgress] = useState(0);

  const allCategories = useMemo(
    () => [...new Set([...categories, ...suggestedCategories].filter(Boolean))],
    [categories, suggestedCategories]
  );

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.name} ${p.sku || ""} ${p.model_number || ""} ${p.category || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [products, productQuery]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || null,
    [products, selectedProductId]
  );

  const acceptPdf = (next) => {
    if (!next) return;
    const isPdf = next.type === "application/pdf" || next.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      toast.error("PDF only", "Manuals must be uploaded as PDF files.");
      return;
    }
    if (next.size > 10 * 1024 * 1024) {
      toast.error("File too large", "Manual PDFs must be under 10 MB.");
      return;
    }
    setFile(next);
    setExtractedOnce(false);
    if (!title.trim()) {
      setTitle(next.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim());
    }
  };

  const acceptVideo = (next) => {
    if (!next) return;
    const okType =
      (next.type && next.type.startsWith("video/")) || VIDEO_EXT_RE.test(next.name);
    if (!okType) {
      toast.error("Unsupported video format", "Choose an MP4, WebM, M4V, or MOV file.");
      return;
    }
    if (next.size > 100 * 1024 * 1024) {
      toast.error("Video too large", "Instructional videos must be 100 MB or smaller.");
      return;
    }
    setVideoFile(next);
  };

  const handleExtractWithGemini = async () => {
    if (!file) {
      toast.error("Select a manual first", "Choose a PDF manual before running AI extraction.");
      return;
    }
    setExtracting(true);
    try {
      const res = await extractProductFromManual(file);
      const ex = res?.extracted || {};
      setNewProduct({
        name: ex.name || "",
        model_number: ex.model_number || "",
        manufacturer: ex.manufacturer || "",
        sku: ex.sku || "",
        category: ex.category || "",
        description: ex.description || "",
      });
      setNewSpecs(
        ex.specs?.length
          ? ex.specs.map((item) => ({ label: item.label || "", value: item.value || "" }))
          : [{ label: "", value: "" }]
      );
      setSuggestedCategories(res?.existing_categories || []);
      setExtractedOnce(true);
      toast.success(
        "Product details extracted",
        "Review and adjust any field below, then confirm to save."
      );
    } catch (error) {
      toast.error("AI extraction failed", unwrapError(error));
    } finally {
      setExtracting(false);
    }
  };

  const handleSelectExisting = (id) => {
    setSelectedProductId(id);
    const prod = products.find((p) => p.id === id);
    if (prod) {
      setExistingPatch({
        name: prod.name || "",
        model_number: prod.model_number || "",
        manufacturer: prod.manufacturer || "",
        sku: prod.sku || "",
        category: prod.category || "",
        description: prod.description || "",
      });
    } else {
      setExistingPatch(emptyProductForm());
    }
  };

  const resetAll = () => {
    setFile(null);
    setVideoFile(null);
    setTitle("");
    setDocumentType("Operator Manual");
    setVersion("v1.0");
    setNewProduct(emptyProductForm());
    setNewSpecs([{ label: "", value: "" }]);
    setExtractedOnce(false);
    setEditExistingProduct(false);
    setProgress(0);
    setVideoProgress(0);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!file) {
      toast.error("Add a PDF manual", "Choose the PDF manual you want to upload.");
      return;
    }
    if (!title.trim()) {
      toast.error("Document title required", "Provide a clear document name for citations.");
      return;
    }

    setBusy(true);
    setProgress(0);
    setVideoProgress(0);

    try {
      let targetProductId = selectedProductId;

      if (mode === "create") {
        if (!newProduct.name.trim()) {
          toast.error("Product name required", "Enter or extract the product name before saving.");
          setBusy(false);
          return;
        }
        if (!newProduct.category.trim()) {
          toast.error("Category required", "Select an existing category or enter a new one.");
          setBusy(false);
          return;
        }
        const created = await createProduct({
          name: newProduct.name.trim(),
          sku: newProduct.sku.trim() ? newProduct.sku.trim().toUpperCase() : null,
          model_number: newProduct.model_number.trim() || null,
          manufacturer: newProduct.manufacturer.trim() || null,
          category: newProduct.category.trim(),
          description: newProduct.description.trim() || `${newProduct.name.trim()} product documentation.`,
          specs: newSpecs.filter((row) => row.label.trim() && row.value.trim()),
        });
        targetProductId = created.id;
      } else {
        if (!targetProductId) {
          toast.error("Select a product", "Choose the existing product this document belongs to.");
          setBusy(false);
          return;
        }
        if (editExistingProduct) {
          await updateProduct(targetProductId, {
            name: existingPatch.name.trim() || undefined,
            model_number: existingPatch.model_number.trim() || null,
            manufacturer: existingPatch.manufacturer.trim() || null,
            sku: existingPatch.sku.trim() ? existingPatch.sku.trim().toUpperCase() : undefined,
            category: existingPatch.category.trim() || undefined,
            description: existingPatch.description.trim() || undefined,
          });
        }
      }

      await uploadManual({
        file,
        product_id: targetProductId,
        title: title.trim(),
        version: version.trim() || "v1.0",
        document_type: documentType,
        onProgress: setProgress,
      });

      if (videoFile) {
        try {
          await uploadProductVideo({
            product_id: targetProductId,
            file: videoFile,
            onProgress: setVideoProgress,
          });
          toast.success(
            "Manual & video uploaded",
            "Document indexing started and instructional video was saved."
          );
        } catch (videoErr) {
          toast.error(
            "Manual uploaded, video failed",
            unwrapError(videoErr)
          );
        }
      } else {
        toast.success(
          "Manual queued for indexing",
          "The RAG pipeline is extracting, chunking, and embedding this version."
        );
      }

      resetAll();
      onUploaded?.();
    } catch (error) {
      toast.error("Upload failed", unwrapError(error));
    } finally {
      setBusy(false);
      setProgress(0);
      setVideoProgress(0);
    }
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">
            Upload product manual &amp; knowledge source
          </h2>
          <p className="mt-1 text-[12px] text-ink/50">
            Select your PDF manual first, then create a product with AI extraction or attach it to an existing product.
          </p>
        </div>

        <Tabs
          id="kb-upload-mode"
          value={mode}
          onChange={setMode}
          tabs={[
            { value: "create", label: "Create product from manual", icon: FolderPlus },
            { value: "existing", label: "Upload to existing product", icon: Layers },
          ]}
        />
      </div>

      <form onSubmit={submit} className="space-y-5 p-5">
        {/* Step 1: Document + Optional Video + Version metadata */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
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
                acceptPdf(event.dataTransfer.files?.[0]);
              }}
              className={cn(
                "flex min-h-[146px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-5 text-center transition-all duration-200",
                dragging
                  ? "border-aqua bg-aqua/5 ring-4 ring-aqua/10"
                  : "border-slate-300 bg-slate-50/60 hover:border-brand/40 hover:bg-brand/5"
              )}
            >
              <span className="mb-2 flex size-9 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
                <UploadCloud className="size-4.5 text-brand" aria-hidden="true" />
              </span>
              {file ? (
                <>
                  <p className="line-clamp-2 max-w-full text-[12.5px] font-medium text-ink">{file.name}</p>
                  <p className="mt-1 font-mono text-[10.5px] text-ink/45">
                    {sizeLabel(file.size)} · click to replace PDF
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[12.5px] font-medium text-ink">Step 1: Drop PDF manual or browse</p>
                  <p className="mt-1 text-[11px] text-ink/45">PDF up to 10 MB · text &amp; scanned PDFs supported</p>
                </>
              )}
              <input
                ref={inputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(event) => {
                  acceptPdf(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </div>

            {/* Optional Product Video Field */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-ink/70">
                  <Film className="size-3.5 text-brand" aria-hidden="true" />
                  Optional product instructional video
                </span>
                {videoFile && (
                  <button
                    type="button"
                    onClick={() => setVideoFile(null)}
                    className="inline-flex items-center gap-1 text-[11px] text-ink/45 hover:text-danger"
                  >
                    <X className="size-3" />
                    Remove
                  </button>
                )}
              </div>
              {videoFile ? (
                <p className="mt-1.5 truncate font-mono text-[11px] text-ink/65">
                  {videoFile.name} ({sizeLabel(videoFile.size)})
                </p>
              ) : (
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-[11px] text-ink/45">MP4, WebM or MOV (max 100 MB). Saved per product.</p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => videoInputRef.current?.click()}
                  >
                    Choose video
                  </Button>
                </div>
              )}
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                className="hidden"
                onChange={(event) => {
                  acceptVideo(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 lg:col-span-7">
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block sm:col-span-2">
                <span className={labelClass}>Document title</span>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="AquaPure W-20 Operator Manual"
                  className={fieldClass}
                />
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

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className={labelClass}>Document type</span>
                <select
                  value={documentType}
                  onChange={(event) => setDocumentType(event.target.value)}
                  className={fieldClass}
                >
                  {DOC_TYPES.map((dt) => (
                    <option key={dt} value={dt}>
                      {dt}
                    </option>
                  ))}
                </select>
              </label>

              {mode === "create" && (
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 w-full"
                    loading={extracting}
                    disabled={!file || busy}
                    onClick={handleExtractWithGemini}
                  >
                    <Sparkles className="size-4" aria-hidden="true" />
                    {extractedOnce ? "Re-extract with Gemini AI" : "Extract product details with AI"}
                  </Button>
                </div>
              )}
            </div>

            {mode === "create" ? (
              <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[12px] font-semibold text-ink">
                    New product details (reviewed &amp; saved on confirm)
                  </p>
                  <span className="font-mono text-[10px] text-ink/40">
                    Missing fields stay blank
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className={labelClass}>Product name *</span>
                    <input
                      value={newProduct.name}
                      onChange={(e) => setNewProduct((p) => ({ ...p, name: e.target.value }))}
                      placeholder="AquaPure W-20 Laboratory Water Purifier"
                      className={fieldClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Category * (select or type new)</span>
                    <input
                      list="kb-product-categories"
                      value={newProduct.category}
                      onChange={(e) => setNewProduct((p) => ({ ...p, category: e.target.value }))}
                      placeholder="Water Purification Systems"
                      className={fieldClass}
                    />
                    <datalist id="kb-product-categories">
                      {allCategories.map((cat) => (
                        <option key={cat} value={cat} />
                      ))}
                    </datalist>
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className={labelClass}>Model number</span>
                    <input
                      value={newProduct.model_number}
                      onChange={(e) => setNewProduct((p) => ({ ...p, model_number: e.target.value }))}
                      placeholder="W-20"
                      className={`${fieldClass} font-mono`}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>SKU</span>
                    <input
                      value={newProduct.sku}
                      onChange={(e) => setNewProduct((p) => ({ ...p, sku: e.target.value }))}
                      placeholder="Auto if blank"
                      className={`${fieldClass} font-mono`}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Manufacturer</span>
                    <input
                      value={newProduct.manufacturer}
                      onChange={(e) => setNewProduct((p) => ({ ...p, manufacturer: e.target.value }))}
                      placeholder="Biorad Medisys"
                      className={fieldClass}
                    />
                  </label>
                </div>

                <label className="block">
                  <span className={labelClass}>Description</span>
                  <textarea
                    rows={2}
                    value={newProduct.description}
                    onChange={(e) => setNewProduct((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Concise summary extracted from manual or entered manually."
                    className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12.5px] text-ink placeholder:text-ink/35 focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15"
                  />
                </label>

                <div>
                  <span className={labelClass}>Technical specifications</span>
                  <div className="mt-1.5">
                    <SpecsEditor value={newSpecs} onChange={setNewSpecs} />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className={labelClass}>Filter existing products</span>
                    <div className="relative mt-1.5">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink/35" />
                      <input
                        value={productQuery}
                        onChange={(e) => setProductQuery(e.target.value)}
                        placeholder="Search by name, SKU or category…"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-[12.5px] text-ink placeholder:text-ink/35 focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className={labelClass}>Select product *</span>
                    <select
                      value={selectedProductId}
                      onChange={(e) => handleSelectExisting(e.target.value)}
                      className={fieldClass}
                    >
                      <option value="">Choose product ({filteredProducts.length})…</option>
                      {filteredProducts.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.sku || product.id.slice(0, 6)} · {product.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {selectedProduct && (
                  <div className="rounded-xl border border-slate-200/70 bg-white px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[12.5px] font-medium text-ink">{selectedProduct.name}</p>
                        <p className="text-[11px] text-ink/50">
                          {selectedProduct.category}
                          {selectedProduct.model_number ? ` · Model ${selectedProduct.model_number}` : ""}
                          {selectedProduct.manufacturer ? ` · ${selectedProduct.manufacturer}` : ""}
                        </p>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] font-medium text-ink/70">
                        <input
                          type="checkbox"
                          checked={editExistingProduct}
                          onChange={(e) => setEditExistingProduct(e.target.checked)}
                          className="size-3.5 rounded border-slate-300 text-brand focus:ring-aqua"
                        />
                        Edit product metadata
                      </label>
                    </div>

                    {editExistingProduct && (
                      <div className="mt-3 grid gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-2">
                        <input
                          value={existingPatch.name}
                          onChange={(e) => setExistingPatch((p) => ({ ...p, name: e.target.value }))}
                          placeholder="Product name"
                          className={fieldClass}
                        />
                        <input
                          value={existingPatch.category}
                          onChange={(e) => setExistingPatch((p) => ({ ...p, category: e.target.value }))}
                          placeholder="Category"
                          className={fieldClass}
                        />
                        <input
                          value={existingPatch.model_number}
                          onChange={(e) => setExistingPatch((p) => ({ ...p, model_number: e.target.value }))}
                          placeholder="Model number"
                          className={fieldClass}
                        />
                        <input
                          value={existingPatch.manufacturer}
                          onChange={(e) => setExistingPatch((p) => ({ ...p, manufacturer: e.target.value }))}
                          placeholder="Manufacturer"
                          className={fieldClass}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {(busy || progress > 0 || videoProgress > 0) && (
              <div className="space-y-1.5">
                {progress > 0 && (
                  <div>
                    <p className="mb-1 text-[10.5px] font-mono text-ink/50">Manual upload: {progress}%</p>
                    <ProgressBar value={progress} />
                  </div>
                )}
                {videoProgress > 0 && (
                  <div>
                    <p className="mb-1 text-[10.5px] font-mono text-ink/50">Video upload: {videoProgress}%</p>
                    <ProgressBar value={videoProgress} />
                  </div>
                )}
              </div>
            )}

            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-ink/45">
                Existing versions remain intact when uploading a new version or supplementary guide.
              </p>
              <Button type="submit" loading={busy} disabled={!file}>
                {mode === "create" ? "Confirm product & upload manual" : "Upload & index document"}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </Card>
  );
}
