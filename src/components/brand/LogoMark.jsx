import { cn } from "@/lib/utils";

export default function LogoMark({ className = "size-10", subtle = false }) {
  return (
    <span
      className={cn(
        "relative inline-flex items-center justify-center rounded-xl p-[1.5px]",
        subtle ? "bg-white/20" : "bg-signature shadow-[0_6px_20px_-8px_rgba(34,211,238,0.7)]",
        className
      )}
    >
      <span className="flex size-full items-center justify-center rounded-[10px] bg-ink">
        <svg viewBox="0 0 24 24" fill="none" className="size-[68%]" aria-hidden="true">
          <path
            d="M12 2.9l7.5 4.33v8.66L12 20.22 4.5 15.89V7.23z"
            stroke="url(#ba-gradient)"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="2.1" fill="url(#ba-gradient)" />
          <circle cx="12" cy="4.6" r="1.05" fill="#22D3EE" />
          <circle cx="18.4" cy="15.9" r="1.05" fill="#34D399" />
          <circle cx="5.6" cy="15.9" r="1.05" fill="#22D3EE" />
          <path
            d="M12 9.9V5.7M13.8 13.1l3.4 2M10.2 13.1l-3.4 2"
            stroke="url(#ba-gradient)"
            strokeWidth="1"
          />
          <defs>
            <linearGradient id="ba-gradient" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
              <stop stopColor="#22D3EE" />
              <stop offset="0.6" stopColor="#34D399" />
              <stop offset="1" stopColor="#0E7490" />
            </linearGradient>
          </defs>
        </svg>
      </span>
    </span>
  );
}