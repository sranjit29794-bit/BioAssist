import { forwardRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const variants = {
  primary:
    "bg-signature-primary text-white shadow-glow hover:brightness-110 active:brightness-95",
  secondary:
    "bg-white text-ink border border-slate-200/90 shadow-sm hover:bg-slate-50 hover:border-slate-300",
  outline:
    "border border-brand/30 text-brand bg-brand/5 hover:bg-brand/10",
  ghost: "text-ink/70 hover:text-ink hover:bg-ink/[0.06]",
  danger: "bg-danger text-white shadow-[0_8px_24px_-12px_rgba(220,38,38,0.6)] hover:bg-[#B91C1C]",
  dark: "bg-ink text-white hover:bg-ink-soft",
};

const sizes = {
  sm: "h-9 px-3 text-[13px] rounded-lg gap-1.5",
  md: "h-11 px-4 text-sm rounded-xl gap-2",
  lg: "h-12 px-6 text-[15px] rounded-xl gap-2",
  icon: "size-11 rounded-xl justify-center",
};

const Button = forwardRef(function Button(
  { variant = "primary", size = "md", loading = false, className, children, disabled, type = "button", ...props },
  ref
) {
  const reduce = useReducedMotion();

  return (
    <motion.button
      ref={ref}
      type={type}
      whileTap={reduce || disabled || loading ? undefined : { scale: 0.98 }}
      disabled={disabled || loading}
      className={cn(
        "inline-flex select-none items-center justify-center font-medium transition-all duration-200",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aqua/70 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
        "disabled:cursor-not-allowed disabled:opacity-55",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </motion.button>
  );
});

export default Button;