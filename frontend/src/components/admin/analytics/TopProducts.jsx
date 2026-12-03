import { motion, useReducedMotion } from "framer-motion";
import { Card } from "@/components/kit/Card";
import { cn } from "@/lib/utils";

export default function TopProducts({ items = [], className }) {
  const reduce = useReducedMotion();
  const max = Math.max(1, ...items.map((item) => item.questions));

  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">Most asked products</h2>
          <p className="mt-1 text-[12px] text-ink/50">Questions answered from each product's manuals.</p>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink/30">by citations</span>
      </div>

      <ul className="space-y-3.5 px-5 pb-5 pt-4">
        {items.map((item, index) => (
          <li key={item.sku} className="grid grid-cols-[52px_1fr_44px] items-center gap-3">
            <span className="font-mono text-[10px] font-medium text-ink/50">{item.sku}</span>
            <div className="min-w-0">
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <motion.div
                  initial={reduce ? false : { width: 0 }}
                  animate={{ width: `${(item.questions / max) * 100}%` }}
                  transition={reduce ? { duration: 0 } : { duration: 0.7, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full bg-signature"
                />
              </div>
              <p className="mt-1 truncate text-[10px] text-ink/35">{item.name}</p>
            </div>
            <span className="text-right font-mono text-[11px] tabular text-ink/60">{item.questions}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}