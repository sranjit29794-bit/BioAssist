import { useEffect, useState } from "react";
import Button from "@/components/kit/Button";
import Modal from "@/components/kit/Modal";
import toast from "@/components/kit/toast";
import SpecsEditor from "@/components/admin/products/SpecsEditor";
import { createProduct, updateProduct } from "@/api/products";
import { fieldErrors, unwrapError } from "@/api/client";

const fieldClass =
  "mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[12.5px] text-ink placeholder:text-ink/35 focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15";
const labelClass = "text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/60";
const errorClass = "mt-1 block text-[11px] font-medium text-danger";

export default function ProductForm({ open, product, categories = [], onOpenChange, onSaved }) {
  const editing = Boolean(product?.id);
  const [form, setForm] = useState({ name: "", sku: "", category: "", description: "" });
  const [specs, setSpecs] = useState([{ label: "", value: "" }]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      name: product?.name || "",
      sku: product?.sku || "",
      category: product?.category || categories[0] || "",
      description: product?.description || "",
    });
    setSpecs(product?.specs?.length ? product.specs.map((row) => ({ ...row })) : [{ label: "", value: "" }]);
    setErrors({});
  }, [open, product, categories]);

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = "Add the product name.";
    if (!form.sku.trim()) next.sku = "Add a SKU.";
    if (!form.category.trim()) next.category = "Pick a category.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim().toUpperCase(),
        category: form.category.trim(),
        description: form.description.trim(),
        specs,
      };
      if (editing) {
        await updateProduct(product.id, payload);
        toast.success("Product updated", `${payload.name} saved.`);
      } else {
        await createProduct(payload);
        toast.success("Product added", `${payload.name} is now in the catalogue.`);
      }
      onSaved?.();
      onOpenChange(false);
    } catch (error) {
      setErrors((prev) => ({ ...prev, ...fieldErrors(error) }));
      toast.error(editing ? "Could not save" : "Could not add product", unwrapError(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit product" : "Add product"}
      description="The catalogue is shared by both portals and by the assistant's citations."
      size="lg"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="product-form" size="sm" loading={saving}>
            {editing ? "Save changes" : "Add product"}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit} className="space-y-4">
        <button type="submit" tabIndex={-1} aria-hidden="true" className="sr-only">
          Save product
        </button>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>Product name</span>
            <input
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="BA-480 Clinical Chemistry Analyzer"
              className={fieldClass}
              autoFocus
            />
            {errors.name && <span className={errorClass}>{errors.name}</span>}
          </label>

          <label className="block">
            <span className={labelClass}>SKU</span>
            <input
              value={form.sku}
              onChange={(event) => update("sku", event.target.value)}
              placeholder="BA-480"
              className={`${fieldClass} font-mono`}
            />
            {errors.sku && <span className={errorClass}>{errors.sku}</span>}
          </label>
        </div>

        <label className="block">
          <span className={labelClass}>Category</span>
          <input
            list="product-categories"
            value={form.category}
            onChange={(event) => update("category", event.target.value)}
            placeholder="Clinical chemistry"
            className={fieldClass}
          />
          <datalist id="product-categories">
            {categories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
          {errors.category && <span className={errorClass}>{errors.category}</span>}
        </label>

        <label className="block">
          <span className={labelClass}>Description</span>
          <textarea
            value={form.description}
            onChange={(event) => update("description", event.target.value)}
            rows={4}
            placeholder="What the instrument does and who it suits."
            className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12.5px] leading-relaxed text-ink placeholder:text-ink/35 focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15"
          />
        </label>

        <div>
          <span className={labelClass}>Specifications</span>
          <div className="mt-1.5">
            <SpecsEditor value={specs} onChange={setSpecs} />
          </div>
        </div>
      </form>
    </Modal>
  );
}