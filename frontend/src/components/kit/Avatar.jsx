import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-7 text-[10px]",
  md: "size-9 text-[11px]",
  lg: "size-11 text-[13px]",
};

function initialsOf(name = "") {
  return name
    .replace(/^Dr\.?\s+/i, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default function Avatar({ name = "", size = "md", className, tone = "gradient" }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-2 ring-white",
        tone === "gradient" ? "bg-signature-primary text-white" : "bg-ink text-white",
        SIZES[size],
        className
      )}
      title={name}
    >
      {initialsOf(name)}
    </span>
  );
}