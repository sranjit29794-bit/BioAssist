import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, LogOut, ShieldAlert } from "lucide-react";
import Button from "@/components/kit/Button";
import { useAuth } from "@/context/AuthContext";
import { homeForRole } from "@/lib/session";

export default function Forbidden() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-ink px-6 text-center text-white">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute left-1/2 top-1/2 size-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/25 blur-[120px]" />
        <div className="hex-grid absolute inset-0 opacity-50" />
      </div>

      <div className="relative z-10 max-w-md">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06]">
          <ShieldAlert className="size-6 text-aqua" aria-hidden="true" />
        </span>
        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.24em] text-white/40">Error 403</p>
        <h1 className="mt-3 font-heading text-[30px] font-semibold tracking-tight">
          This portal isn’t yours
        </h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-white/55">
          Your account is signed in as{" "}
          <span className="font-mono text-aqua">{user?.role || "UNKNOWN"}</span>. Distributor and admin
          areas are separate products with separate permissions.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
          <Button variant="primary" onClick={() => navigate({ to: user ? homeForRole(user.role) : "/portal-login" })}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Go to my portal
          </Button>
          <Button
            variant="ghost"
            className="text-white/60 hover:bg-white/10 hover:text-white"
            onClick={async () => {
              await logout();
              navigate({ to: "/portal-login", replace: true });
            }}
          >
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </Button>
        </div>

        <p className="mt-6 text-[11.5px] text-white/30">
          Need access? Ask your Biorad Medisys account manager to adjust your role.
        </p>
        <Link to="/portal-login" className="mt-2 inline-block text-[11.5px] text-white/40 underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </div>
    </div>
  );
}