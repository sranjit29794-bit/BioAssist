import { useEffect, useState } from "react";
import Button from "@/components/kit/Button";
import Modal from "@/components/kit/Modal";
import toast from "@/components/kit/toast";
import { createDistributor, updateDistributor } from "@/api/admin";
import { fieldErrors, unwrapError } from "@/api/client";

const fieldClass =
  "mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[12.5px] text-ink placeholder:text-ink/35 focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15";
const labelClass = "text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/60";
const errorClass = "mt-1 block text-[11px] font-medium text-danger";

const EMPTY = { name: "", email: "", company: "", city: "" };

export default function DistributorForm({ open, distributor, onOpenChange, onSaved }) {
  const editing = Boolean(distributor?.id);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      name: distributor?.name || "",
      email: distributor?.email || "",
      company: distributor?.company || "",
      city: distributor?.city || "",
    });
    setErrors({});
  }, [open, distributor]);

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = "Add a contact name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = "Enter a valid email address.";
    if (!form.company.trim()) next.company = "Add the company name.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        company: form.company.trim(),
        city: form.city.trim(),
      };
      let result;
      if (editing) {
        await updateDistributor(distributor.id, payload);
        toast.success("Distributor updated", `${payload.company} saved.`);
      } else {
        result = await createDistributor(payload);
        toast.success("Distributor added", `${payload.company} can start onboarding.`);
      }
      onSaved?.(result);
      onOpenChange(false);
    } catch (error) {
      setErrors((prev) => ({ ...prev, ...fieldErrors(error) }));
      toast.error(editing ? "Could not save" : "Could not add distributor", unwrapError(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit distributor" : "Add distributor"}
      description={
        editing
          ? "Update the account details for this distributor."
          : "Create the account and send the contact their onboarding link."
      }
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="distributor-form" size="sm" loading={saving}>
            {editing ? "Save changes" : "Add distributor"}
          </Button>
        </>
      }
    >
      <form id="distributor-form" onSubmit={submit} className="space-y-4">
        <button type="submit" tabIndex={-1} aria-hidden="true" className="sr-only">
          Save distributor
        </button>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>Contact name</span>
            <input
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="Ananya Rao"
              className={fieldClass}
              autoFocus
            />
            {errors.name && <span className={errorClass}>{errors.name}</span>}
          </label>

          <label className="block">
            <span className={labelClass}>Email</span>
            <input
              type="email"
              value={form.email}
              onChange={(event) => update("email", event.target.value)}
              placeholder="name@company.in"
              className={fieldClass}
            />
            {errors.email && <span className={errorClass}>{errors.email}</span>}
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>Company</span>
            <input
              value={form.company}
              onChange={(event) => update("company", event.target.value)}
              placeholder="Medisys West Diagnostics"
              className={fieldClass}
            />
            {errors.company && <span className={errorClass}>{errors.company}</span>}
          </label>

          <label className="block">
            <span className={labelClass}>City</span>
            <input
              value={form.city}
              onChange={(event) => update("city", event.target.value)}
              placeholder="Pune"
              className={fieldClass}
            />
          </label>
        </div>

        {!editing && (
          <p className="rounded-xl bg-canvas px-3 py-2 text-[11.5px] leading-relaxed text-ink/50">
            New accounts start active with onboarding at 0%. The distributor sets their own password from the invite.
          </p>
        )}
      </form>
    </Modal>
  );
}