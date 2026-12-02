import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const initials = (name = "") =>
  name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

export default function TicketThread({ messages = [] }) {
  return (
    <ul className="space-y-3.5">
      {messages.map((message) => {
        const support = message.role === "support";
        return (
          <li key={message.id} className={cn("flex gap-2.5", !support && "flex-row-reverse")}>
            <span
              className={cn(
                "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-[9.5px] font-semibold",
                support ? "bg-signature text-ink" : "bg-ink text-white/85"
              )}
              aria-hidden="true"
            >
              {initials(message.author)}
            </span>

            <div className={cn("max-w-[86%]", !support && "flex flex-col items-end")}>
              <div
                className={cn(
                  "rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed",
                  support
                    ? "rounded-tl-sm border border-slate-200/80 bg-white text-ink/80 shadow-sm"
                    : "rounded-tr-sm bg-ink text-white/90"
                )}
              >
                <p className="whitespace-pre-wrap">{message.body}</p>
              </div>
              <p className="mt-1 font-mono text-[9.5px] text-ink/30">
                {message.author} · {support ? "Biorad support" : "Distributor"} · {formatDateTime(message.at)}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}