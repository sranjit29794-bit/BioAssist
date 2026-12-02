import { Link } from "@tanstack/react-router";
import { ArrowRight, Sparkles } from "lucide-react";
import Badge from "@/components/kit/Badge";
import { Card } from "@/components/kit/Card";
import { cn } from "@/lib/utils";

export default function UnansweredList({ items = [], className }) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">Top unanswered questions</h2>
          <p className="mt-1 text-[12px] text-ink/50">
            Questions the assistant abstained on, ranked by how often they were asked.
          </p>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink/30">{items.length} topics</span>
      </div>

      <div className="mx-5 mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-aqua/30 bg-aqua/5 px-3 py-2">
        <Sparkles className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
        <p className="text-[11.5px] text-ink/60">Add a manual covering these topics</p>
        <Link
          to="/admin/knowledge"
          className="ml-auto inline-flex items-center gap-1 text-[11.5px] font-medium text-brand transition-colors hover:text-brand-dark"
        >
          Open Knowledge Base
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </div>

      <ul className="mt-2 divide-y divide-slate-100 px-5 pb-2">
        {items.map((item, index) => (
          <li key={item.id} className="flex items-start gap-3 py-3">
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-slate-100 font-mono text-[9.5px] text-ink/45">
              {index + 1}
            </span>
            <p className="min-w-0 flex-1 text-[12px] leading-snug text-ink/75">{item.question}</p>
            <Badge mono tone="neutral" className="shrink-0">
              {item.product_sku}
            </Badge>
            <span className="shrink-0 font-mono text-[10.5px] tabular text-ink/40">{item.count}×</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}