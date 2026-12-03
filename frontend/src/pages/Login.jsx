import BrandPanel from "@/components/login/BrandPanel";
import LoginForm from "@/components/login/LoginForm";
import LogoMark from "@/components/brand/LogoMark";

export default function Login() {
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
          <LoginForm />
        </div>

        <p className="px-6 pb-6 text-center text-[11px] leading-relaxed text-ink/40">
          Prototype — all products, distributors and tickets are fictional (synthetic data).
        </p>
      </div>
    </div>
  );
}