import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { AlertCircle, ArrowRight, Eye, EyeOff } from "lucide-react";
import Button from "@/components/kit/Button";
import { useAuth } from "@/context/AuthContext";
import { USE_MOCK, unwrapError } from "@/api/client";
import { homeForRole } from "@/lib/session";
import { cn } from "@/lib/utils";

const DEMO = {
  DISTRIBUTOR: { email: "distributor@demo.com", password: "demo1234" },
  ADMIN: { email: "admin@demo.com", password: "demo1234" },
};

export default function LoginForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const shake = useAnimationControls();

  const [intent, setIntent] = useState("DISTRIBUTOR");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const runShake = () => {
    if (reduce) return;
    shake.start({ x: [0, -9, 9, -6, 6, 0], transition: { duration: 0.42 } });
  };

  const submit = async (credentials) => {
    const payload = credentials ?? { email, password };
    const next = {};

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      next.email = "Enter a valid email address.";
    }
    if (!payload.password || payload.password.length < 6) {
      next.password = "Password must be at least 6 characters.";
    }

    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) {
      runShake();
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(payload);
      navigate({ to: user.must_change_password ? "/change-password" : homeForRole(user.role) });
    } catch (error) {
      setFormError(unwrapError(error));
      setSubmitting(false);
      runShake();
    }
  };

  const applyDemo = (role) => {
    const credentials = DEMO[role];
    setIntent(role);
    setEmail(credentials.email);
    setPassword(credentials.password);
    setErrors({});
    submit(credentials);
  };

  const pickRole = (role) => {
    setIntent(role);
    if (USE_MOCK) {
      setEmail(DEMO[role].email);
      setPassword(DEMO[role].password);
      setErrors({});
    }
  };

  const fieldClass = (invalid) =>
    cn(
      "h-12 w-full rounded-xl border bg-white pl-10 pr-3 text-sm text-ink transition-all duration-200 placeholder:text-ink/35",
      "focus:outline-none focus:ring-4",
      invalid
        ? "border-danger/60 focus:border-danger focus:ring-danger/10"
        : "border-slate-200 focus:border-aqua focus:ring-aqua/15"
    );

  return (
    <motion.div
      animate={shake}
      className="w-full max-w-[430px] rounded-[24px] border border-slate-200/70 bg-white p-6 shadow-[0_28px_70px_-34px_rgba(11,27,43,0.35)] sm:p-8"
    >
      <div className="mb-6">
        <h2 className="font-heading text-[22px] font-semibold tracking-tight text-ink">
          Sign in to your portal
        </h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink/50">
          Choose a portal, then use the credentials issued by Biorad Medisys.
        </p>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100/80 p-1">
        {[
          { role: "DISTRIBUTOR", label: "Distributor" },
          { role: "ADMIN", label: "Admin" },
        ].map((tab) => {
          const active = intent === tab.role;
          return (
            <button
              key={tab.role}
              type="button"
              onClick={() => pickRole(tab.role)}
              className={cn(
                "relative h-9 rounded-lg text-[13px] font-medium transition-colors",
                active ? "text-white" : "text-ink/55 hover:text-ink"
              )}
            >
              {active && (
                <motion.span
                  layoutId="login-role-pill"
                  className="absolute inset-0 rounded-lg bg-signature-primary shadow-sm"
                  transition={{ type: "spring", stiffness: 420, damping: 36 }}
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="space-y-4"
      >
        <div>
          <label htmlFor="email" className="mb-1.5 block text-[12.5px] font-medium text-ink/70">
            Work email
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
              <rect x="3" y="5" width="18" height="14" rx="2.5" />
              <path d="M3.5 7l8.5 6 8.5-6" />
            </svg>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              placeholder="you@company.com"
              aria-invalid={Boolean(errors.email)}
              className={fieldClass(Boolean(errors.email))}
            />
          </div>
          {errors.email && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-danger">
              <AlertCircle className="size-3.5" aria-hidden="true" />
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-[12.5px] font-medium text-ink/70">
            Password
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
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder="••••••••"
              aria-invalid={Boolean(errors.password)}
              className={cn(fieldClass(Boolean(errors.password)), "pr-11")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-lg text-ink/40 transition-colors hover:bg-slate-100 hover:text-ink/70"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-danger">
              <AlertCircle className="size-3.5" aria-hidden="true" />
              {errors.password}
            </p>
          )}
        </div>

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
          Sign in to {intent === "ADMIN" ? "admin console" : "distributor portal"}
          {!submitting && <ArrowRight className="size-4" aria-hidden="true" />}
        </Button>
      </form>

      {USE_MOCK && (
        <>
          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink/35">
              demo access
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <Button variant="secondary" size="sm" disabled={submitting} onClick={() => applyDemo("DISTRIBUTOR")}>
              Use demo Distributor
            </Button>
            <Button variant="secondary" size="sm" disabled={submitting} onClick={() => applyDemo("ADMIN")}>
              Use demo Admin
            </Button>
          </div>
        </>
      )}

      <p className="mt-6 text-center text-[11.5px] leading-relaxed text-ink/40">
        Access is issued by your Biorad Medisys account manager.
        <br />
        Mock mode is on, so no real credentials are stored.
      </p>
    </motion.div>
  );
}