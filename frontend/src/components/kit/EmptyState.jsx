import { cn } from "@/lib/utils";

function Illustration({ variant }) {
  const common = "stroke-current";
  if (variant === "search") {
    return (
      <svg viewBox="0 0 72 72" className="size-16 text-brand/50" fill="none" aria-hidden="true">
        <path d="M36 6l24 14v28L36 62 12 48V20z" className={common} strokeWidth="1.2" strokeOpacity=".35" />
        <circle cx="33" cy="33" r="11" className={common} strokeWidth="1.6" />
        <path d="M41 41l9 9" className={common} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M28 33h10M33 28v10" className={common} strokeWidth="1.2" strokeOpacity=".5" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === "doc") {
    return (
      <svg viewBox="0 0 72 72" className="size-16 text-brand/50" fill="none" aria-hidden="true">
        <path d="M36 6l24 14v28L36 62 12 48V20z" className={common} strokeWidth="1.2" strokeOpacity=".35" />
        <path d="M26 24h14l6 6v18H26z" className={common} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M40 24v6h6M30 36h12M30 41h8" className={common} strokeWidth="1.3" strokeLinecap="round" strokeOpacity=".6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 72 72" className="size-16 text-brand/50" fill="none" aria-hidden="true">
      <path d="M36 6l24 14v28L36 62 12 48V20z" className={common} strokeWidth="1.2" strokeOpacity=".35" />
      <path d="M24 42V30h24v12" className={common} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M24 36h24" className={common} strokeWidth="1.4" strokeOpacity=".6" />
      <circle cx="36" cy="36" r="2.2" className="fill-brand/50" />
    </svg>
  );
}

export default function EmptyState({ title, description, action, variant = "default", className }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <div className="mb-3 rounded-2xl bg-gradient-to-br from-brand/5 to-aqua/10 p-2 ring-1 ring-inset ring-brand/10">
        <Illustration variant={variant} />
      </div>
      <p className="font-heading text-[14px] font-semibold tracking-tight text-ink">{title}</p>
      {description && (
        <p className="mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-ink/50">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}