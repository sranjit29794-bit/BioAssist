import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import BrandPanel from "@/components/login/BrandPanel";
import ChangePasswordForm from "@/components/login/ChangePasswordForm";
import LogoMark from "@/components/brand/LogoMark";
import { useAuth } from "@/context/AuthContext";
import { homeForRole } from "@/lib/session";

export default function ChangePassword() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/login", replace: true });
      return;
    }
    if (!user.must_change_password) {
      navigate({ to: homeForRole(user.role), replace: true });
    }
  }, [user, loading, navigate]);

  if (loading || !user || !user.must_change_password) return null;

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[3fr_2fr]">
      <BrandPanel />

      <div className="flex min-h-screen flex-col">
        <div className="relative overflow-hidden bg-ink px-6 pb-9 pt-7 text-white lg:hidden">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute -left-20 -top-24 size-[320px] rounded-full bg-brand/40 blur-[80px]" />
            <div className="absolute -bottom-24 right-[-10%] size-[260px] rounded-full bg-aqua/25 blur-[90px]" />
            <div className="hex-grid absolute inset-0 opacity-60" />
          </div>
          <div className="relative z-10 flex items-center gap-2.5">
            <LogoMark className="size-9" />
            <div>
              <p className="font-heading text-[15px] font-semibold tracking-tight">BioAssist AI</p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-white/40">Biorad Medisys</p>
            </div>
          </div>
          <h1 className="relative z-10 mt-5 max-w-sm font-heading text-[26px] font-semibold leading-[1.15] tracking-tight">
            Faster answers for <span className="text-signature">Biorad Medisys distributors.</span>
          </h1>
        </div>

        <div className="flex flex-1 items-center justify-center px-4 py-9 sm:px-8">
          <ChangePasswordForm />
        </div>

        <p className="px-6 pb-6 text-center text-[11px] leading-relaxed text-ink/40">
          Prototype — all products, distributors and tickets are fictional (synthetic data).
        </p>
      </div>
    </div>
  );
}
