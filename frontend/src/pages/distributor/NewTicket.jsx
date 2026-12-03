import { useEffect, useState } from "react";
import { Link, useSearch } from "@tanstack/react-router";
import { ArrowLeft, Send } from "lucide-react";
import { Card } from "@/components/kit/Card";
import FileDropzone from "@/components/kit/FileDropzone";
import PageHeader from "@/components/layout/PageHeader";
import PriorityControl from "@/components/distributor/tickets/PriorityControl";
import TicketSuccess from "@/components/distributor/tickets/TicketSuccess";
import { listProducts } from "@/api/products";
import { createTicket } from "@/api/tickets";
import { fieldErrors, unwrapError } from "@/api/client";

const CATEGORIES = ["Installation", "Software", "Hardware", "Delivery", "Other"];

const fieldClass =
  "mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[12.5px] text-ink placeholder:text-ink/35 focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15";

export default function NewTicket() {
  const { question } = useSearch({ from: "/_authed/app/tickets/new" });
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({
    product_id: "",
    category: "Hardware",
    priority: "medium",
    subject: "",
    description: question || "",
  });
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(null);

  useEffect(() => {
    listProducts()
      .then((result) => setProducts(result.items))
      .catch(() => setProducts([]));
  }, []);

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!form.subject.trim()) nextErrors.subject = "Add a short subject.";
    if (!form.description.trim()) nextErrors.description = "Describe what is happening.";
    setErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const ticket = await createTicket({
        ...form,
        product_id: form.product_id || null,
        attachments: files,
      });
      setCreated(ticket);
    } catch (error) {
      setErrors(fieldErrors(error));
      setFormError(unwrapError(error));
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <>
        <PageHeader eyebrow="Service" title="New request" />
        <TicketSuccess ticket={created} />
      </>
    );
  }

  return (
    <>
      <Link
        to="/app/tickets"
        className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-ink/45 transition-colors hover:text-brand"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        All service requests
      </Link>

      <PageHeader
        eyebrow="Service"
        title="New request"
        description="Give the support team enough detail to act on the first reply: the product, what changed, and any error code on screen."
      />

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <form className="space-y-4 p-5" onSubmit={submit}>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/60">Product</span>
                <select
                  value={form.product_id}
                  onChange={(event) => update("product_id", event.target.value)}
                  className={fieldClass}
                >
                  <option value="">No specific product</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/60">Category</span>
                <select
                  value={form.category}
                  onChange={(event) => update("category", event.target.value)}
                  className={fieldClass}
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div>
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/60">Priority</span>
              <div className="mt-1.5">
                <PriorityControl value={form.priority} onChange={(value) => update("priority", value)} />
              </div>
            </div>

            <label className="block">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/60">Subject</span>
              <input
                value={form.subject}
                onChange={(event) => update("subject", event.target.value)}
                placeholder="One line describing the issue"
                className={fieldClass}
              />
              {errors.subject && <span className="mt-1 block text-[11px] font-medium text-danger">{errors.subject}</span>}
            </label>

            <label className="block">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/60">Description</span>
              <textarea
                value={form.description}
                onChange={(event) => update("description", event.target.value)}
                rows={5}
                placeholder="What happened, when it started, and any error code on screen"
                className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12.5px] leading-relaxed text-ink placeholder:text-ink/35 focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15"
              />
              {errors.description && (
                <span className="mt-1 block text-[11px] font-medium text-danger">{errors.description}</span>
              )}
            </label>

            <div>
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/60">Attachments</span>
              <div className="mt-1.5">
                <FileDropzone
                  files={files}
                  onFilesChange={setFiles}
                  accept=".pdf,.jpg,.jpeg,.png"
                  label="Add photos or a log file"
                  hint="PDF, JPG or PNG up to 10 MB each"
                />
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-danger/25 bg-red-50 px-3 py-2.5 text-[12.5px] leading-relaxed text-[#B91C1C]"
              >
                {formError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
              <Link
                to="/app/tickets"
                className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-[13px] font-medium text-ink/70 transition-colors hover:border-slate-300 hover:text-ink"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-signature-primary px-4 text-[13px] font-medium text-white shadow-glow transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="size-3.5" aria-hidden="true" />
                {submitting ? "Sending…" : "Submit request"}
              </button>
            </div>
          </form>
        </Card>

        <Card className="h-fit p-5 lg:col-span-4">
          <h2 className="font-heading text-[14px] font-semibold text-ink">What happens next</h2>
          <ol className="mt-3 space-y-3">
            {[
              { title: "Ticket is opened", text: "You get a TKT number immediately and can track it here." },
              { title: "Engineer assigned", text: "A Biorad engineer owns the request, usually within one working day." },
              { title: "Resolution", text: "The thread keeps every update until you confirm the fix." },
            ].map((item, index) => (
              <li key={item.title} className="flex gap-2.5">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-slate-200 font-mono text-[9.5px] text-ink/40">
                  {index + 1}
                </span>
                <div>
                  <p className="text-[12px] font-medium text-ink/80">{item.title}</p>
                  <p className="text-[11px] leading-relaxed text-ink/45">{item.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </>
  );
}