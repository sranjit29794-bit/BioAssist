import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { AlertCircle, ArrowRight, Building2, Eye, EyeOff, MapPin, User } from "lucide-react";
import Button from "@/components/kit/Button";
import toast from "@/components/kit/toast";
import { useAuth } from "@/context/AuthContext";
import { fieldErrors, unwrapError } from "@/api/client";
import { homeForRole } from "@/lib/session";
import { cn } from "@/lib/utils";

const inputClass = (invalid) =>
  cn(
    "h-12 w-full rounded-xl border bg-white pl-10 pr-11 text-sm text-ink transition-all duration-200 placeholder:text-ink/35",
    "focus:outline-none focus:ring-4",
    invalid
      ? "border-danger/60 focus:border-danger focus:ring-danger/10"
      : "border-slate-200 focus:border-aqua focus:ring-aqua/15"
  );

function TextInput({ id, name, label, value, onChange, error, placeholder, autoComplete, icon: Icon }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[12.5px] font-medium text-ink/70">
        {label}
      </label>
      <div className="relative">
        <Icon
          className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink/35"
          aria-hidden="true"
        />
        <input
          id={id}
          name={name}
          type="text"
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className={cn(inputClass(Boolean(error)), "pr-3.5")}
        />
      </div>
      {error && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-danger">
          <AlertCircle className="size-3.5" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

function PasswordInput({ id, label, value, onChange, error, autoComplete }) {
  const [show, setShow] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[12.5px] font-medium text-ink/70">
        {label}
      </label>
      <div className="relative">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink/35"
          aria-hidden="true"
        >
          <rect x="4.5" y="10" width="15" height="10" rx="2.5" />
          <path d="M8 10V7.5a4 4 0 018 0V10" />
        </svg>
        <input
          id={id}
          name={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="••••••••"
          aria-invalid={Boolean(error)}
          className={inputClass(Boolean(error))}
        />
        <button
          type="button"
          onClick={() => setShow((prev) => !prev)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-lg text-ink/40 transition-colors hover:bg-slate-100 hover:text-ink/70"
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {error && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-danger">
          <AlertCircle className="size-3.5" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

function getInitialProfileValues(user) {
  const emailLocal = String(user?.email || "").split("@")[0].trim().toLowerCase();
  const company = String(user?.company || "").trim();
  const rawName = String(user?.name || "").trim();
  const name = rawName && (company || rawName.toLowerCase() !== emailLocal) ? rawName : "";
  const rawCity = String(user?.city || "").trim();
  const city = rawCity && rawCity !== "—" && rawCity !== "-" ? rawCity : "";
  return { name, company, city };
}

export default function ChangePasswordForm() {
  const { user, completeProfile, logout } = useAuth();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const shake = useAnimationControls();

  const initial = getInitialProfileValues(user);
  const [name, setName] = useState(initial.name);
  const [company, setCompany] = useState(initial.company);
  const [city, setCity] = useState(initial.city);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const next = getInitialProfileValues(user);
    setName((prev) => prev || next.name);
    setCompany((prev) => prev || next.company);
    setCity((prev) => prev || next.city);
  }, [user]);

  const runShake = () => {
    if (reduce) return;
    shake.start({ x: [0, -9, 9, -6, 6, 0], transition: { duration: 0.42 } });
  };

  const validate = () => {
    const next = {};
    const trimmedName = name.trim();
    const trimmedCompany = company.trim();
    const trimmedCity = city.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      next.name = "Enter your full name (2 to 100 characters).";
    }
    if (trimmedCompany.length < 2 || trimmedCompany.length > 100) {
      next.company = "Enter your company name (2 to 100 characters).";
    }
    if (trimmedCity.length < 2 || trimmedCity.length > 100) {
      next.city = "Enter your city (2 to 100 characters).";
    }
    if (
      newPassword.length < 8 ||
      !/[A-Za-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      next.new_password = "Use at least 8 characters with at least one letter and one number.";
    }
    if (confirmPassword !== newPassword) {
      next.confirm_password = "Passwords do not match.";
    }
    return next;
  };

  const submit = async (event) => {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) {
      runShake();
      return;
    }

    setSubmitting(true);
    try {
      const updatedUser = await completeProfile({
        name: name.trim(),
        company: company.trim(),
        city: city.trim(),
        new_password: newPassword,
      });
      toast.success("Profile completed", "Your account is ready.");
      navigate({ to: homeForRole(updatedUser.role), replace: true });
    } catch (error) {
      setErrors((prev) => ({ ...prev, ...fieldErrors(error) }));
      setFormError(unwrapError(error));
      setSubmitting(false);
      runShake();
    }
  };

  return (
    <motion.div
      animate={shake}
      className="w-full max-w-[430px] rounded-[24px] border border-slate-200/70 bg-white p-6 shadow-[0_28px_70px_-34px_rgba(11,27,43,0.35)] sm:p-8"
    >
      <div className="mb-6">
        <h2 className="font-heading text-[22px] font-semibold tracking-tight text-ink">
          Complete your profile
        </h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink/50">
          {user?.email ? `Signed in as ${user.email}. ` : ""}
          Enter your details and set a new password before opening your portal.
        </p>
      </div>

      <form noValidate onSubmit={submit} className="space-y-4">
        <TextInput
          id="full-name"
          name="name"
          label="Full name"
          value={name}
          onChange={(value) => {
            setName(value);
            if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
          }}
          error={errors.name}
          placeholder="Ananya Rao"
          autoComplete="name"
          icon={User}
        />

        <TextInput
          id="company-name"
          name="company"
          label="Company name"
          value={company}
          onChange={(value) => {
            setCompany(value);
            if (errors.company) setErrors((prev) => ({ ...prev, company: undefined }));
          }}
          error={errors.company}
          placeholder="Medisys West Diagnostics"
          autoComplete="organization"
          icon={Building2}
        />

        <TextInput
          id="city"
          name="city"
          label="City"
          value={city}
          onChange={(value) => {
            setCity(value);
            if (errors.city) setErrors((prev) => ({ ...prev, city: undefined }));
          }}
          error={errors.city}
          placeholder="Pune"
          autoComplete="address-level2"
          icon={MapPin}
        />

        <PasswordInput
          id="new-password"
          label="New password"
          value={newPassword}
          onChange={(value) => {
            setNewPassword(value);
            if (errors.new_password) setErrors((prev) => ({ ...prev, new_password: undefined }));
          }}
          error={errors.new_password}
          autoComplete="new-password"
        />

        <PasswordInput
          id="confirm-password"
          label="Confirm new password"
          value={confirmPassword}
          onChange={(value) => {
            setConfirmPassword(value);
            if (errors.confirm_password) setErrors((prev) => ({ ...prev, confirm_password: undefined }));
          }}
          error={errors.confirm_password}
          autoComplete="new-password"
        />

        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-danger/25 bg-red-50 px-3 py-2.5 text-[12.5px] leading-relaxed text-[#B91C1C]"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {formError}
          </div>
        )}

        <Button type="submit" size="lg" loading={submitting} className="w-full">
          Complete profile
          {!submitting && <ArrowRight className="size-4" aria-hidden="true" />}
        </Button>
      </form>

      <p className="mt-6 text-center text-[11.5px] leading-relaxed text-ink/40">
        Minimum 8 characters with at least one letter and one number.{" "}
        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate({ to: "/login", replace: true });
          }}
          className="font-medium text-brand underline-offset-4 hover:underline"
        >
          Sign out
        </button>
      </p>
    </motion.div>
  );
}
