import { Link } from "@tanstack/react-router";
import { ArrowUpRight, MessageSquareText, Ticket, UploadCloud } from "lucide-react";

const ACTIONS = [
  {
    to: "/app/chat",
    label: "Ask AI",
    description: "Grounded answers with the exact manual page cited.",
    icon: MessageSquareText,
  },
  {
    to: "/app/documents",
    label: "Upload document",
    description: "Drop a GST, trade licence, KYC form or agreement for review.",
    icon: UploadCloud,
  },
  {
    to: "/app/tickets/new",
    label: "Raise service request",
    description: "Send an issue straight to the Biorad support team.",
    icon: Ticket,
  },
];

export default function QuickActions() {
  return (
    <div className="grid gap-4 sm:grid-cols-3 lg:col-span-12">
      {ACTIONS.map((action) => (
        <Link
          key={action.to}
          to={action.to}
          className="group flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-lift"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand transition-colors group-hover:bg-signature group-hover:text-ink">
            <action.icon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 font-heading text-[13px] font-semibold text-ink">
              {action.label}
              <ArrowUpRight className="size-3.5 text-ink/25 transition-colors group-hover:text-brand" aria-hidden="true" />
            </p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink/45">{action.description}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}