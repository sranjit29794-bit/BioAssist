import { cn } from "@/lib/utils";

export default function PageHeader({ eyebrow, title, description, actions, icon: Icon, className }) {
  return (
    <div className={cn("mb-6 flex flex-col gap-4 sm:mb-7 sm:flex-row sm:items-start sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand/5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-brand">
            {eyebrow}
          </span>
        )}
        <h1 className="mt-2.5 flex items-center gap-2.5 font-heading text-[25px] font-semibold tracking-tight text-ink sm:text-[30px]">
          {Icon && (
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand/10">
              <Icon className="size-[18px] text-brand" aria-hidden="true" />
            </span>
          )}
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-ink/60">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}