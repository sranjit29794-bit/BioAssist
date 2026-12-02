import { Link } from "@tanstack/react-router";
import { Compass } from "lucide-react";
import LogoMark from "@/components/brand/LogoMark";

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-canvas px-6 text-center">
      <div className="hex-grid-ink pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative z-10 max-w-md">
        <LogoMark className="mx-auto size-11" />
        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.24em] text-brand">Error 404</p>
        <h1 className="mt-3 font-heading text-[30px] font-semibold tracking-tight text-ink">
          That page isn’t in the system
        </h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-ink/55">
          The link may be outdated, or the screen hasn’t been built yet. Everything currently wired
          is listed in the portal navigation.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
          <Link
            to="/"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-signature-primary px-4 text-[13px] font-medium text-white shadow-glow"
          >
            <Compass className="size-4" aria-hidden="true" />
            Back to start
          </Link>
          <Link
            to="/ui-kit"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-[13px] font-medium text-ink/70 hover:border-slate-300 hover:text-ink"
          >
            Component kit
          </Link>
        </div>
      </div>
    </div>
  );
}