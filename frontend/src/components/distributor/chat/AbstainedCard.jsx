import { Link } from "@tanstack/react-router";
import { ArrowRight, ShieldAlert } from "lucide-react";

export default function AbstainedCard({ question }) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
      <div className="flex gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-warn-ink">
          <ShieldAlert className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="font-heading text-[13.5px] font-semibold leading-snug text-amber-900">
            I couldn&apos;t find this in the approved documentation.
          </p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-amber-900/70">
            Rather than guess, I can pass this to the Biorad support team.
          </p>
          <Link
            to="/app/tickets/new"
            search={question ? { question } : {}}
            className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-signature-primary px-3.5 text-[12.5px] font-medium text-white shadow-glow transition-all hover:brightness-110"
          >
            Create a service ticket
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}