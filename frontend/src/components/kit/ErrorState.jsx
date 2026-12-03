import { AlertTriangle, RotateCcw } from "lucide-react";
import Button from "@/components/kit/Button";
import { cn } from "@/lib/utils";

export default function ErrorState({
  title = "We couldn't load this",
  message = "Something went wrong. Please try again.",
  onRetry,
  retryLabel = "Try again",
  compact = false,
  className,
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-red-200/70 bg-red-50/40 px-6 text-center",
        compact ? "py-6" : "py-12",
        className
      )}
    >
      <span className="mb-3 flex size-10 items-center justify-center rounded-xl bg-white text-danger shadow-sm ring-1 ring-red-100">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </span>
      <p className="font-heading text-[14px] font-semibold tracking-tight text-ink">{title}</p>
      <p className="mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-ink/60">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          <RotateCcw className="size-3.5" aria-hidden="true" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}