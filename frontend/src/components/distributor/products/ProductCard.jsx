import { memo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import FictionalBadge from "./FictionalBadge";

function ProductCard({ product }) {
  return (
    <Link
      to="/app/products/$productId"
      params={{ productId: product.id }}
      className="group flex flex-col rounded-2xl border border-slate-200/70 bg-white p-5 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-brand/30 hover:shadow-lift"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-brand/70">{product.category}</span>
        <FictionalBadge />
      </div>

      <h3 className="mt-2 font-heading text-[15px] font-semibold leading-snug tracking-tight text-ink group-hover:text-brand">
        {product.name}
      </h3>
      <p className="mt-1.5 flex-1 text-[12px] leading-relaxed text-ink/50">{product.summary}</p>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="font-mono text-[10.5px] text-ink/35">{product.sku}</span>
        <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-brand opacity-0 transition-opacity group-hover:opacity-100">
          Open
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export default memo(ProductCard);