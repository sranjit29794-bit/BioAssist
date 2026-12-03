import { Sparkles } from "lucide-react";
import FictionalBadge from "./FictionalBadge";

export default function ProductHero({ product, onAsk }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-brand/15 bg-signature-soft p-6 sm:p-7">
      <div className="absolute -right-12 -top-20 size-56 rounded-full bg-aqua/25 blur-3xl" aria-hidden="true" />

      <div className="relative">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-brand">{product.category}</span>
          <FictionalBadge />
        </div>

        <h1 className="mt-2.5 font-heading text-[26px] font-semibold leading-tight tracking-tight text-ink sm:text-[32px]">
          {product.name}
        </h1>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink/60">{product.description}</p>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAsk}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-signature-primary px-4 text-[13px] font-medium text-white shadow-glow transition-all hover:brightness-110"
          >
            <Sparkles className="size-4" aria-hidden="true" />
            Ask AI about this product
          </button>
          <span className="font-mono text-[11px] text-ink/40">SKU {product.sku}</span>
        </div>
      </div>
    </div>
  );
}