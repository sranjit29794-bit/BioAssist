import { cn } from "@/lib/utils";

export default function Skeleton({ className }) {
  return <div className={cn("shimmer rounded-md", className)} aria-hidden="true" />;
}

export function SkeletonText({ lines = 3, className }) {
  return (
    <div className={cn("space-y-2", className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, index) => (
        <div
          key={index}
          className="shimmer h-3 rounded-md"
          style={{ width: index === lines - 1 ? "65%" : "100%" }}
        />
      ))}
    </div>
  );
}