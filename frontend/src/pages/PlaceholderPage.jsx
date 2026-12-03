import { ArrowRight, Layers } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Card } from "@/components/kit/Card";
import EmptyState from "@/components/kit/EmptyState";
import PageHeader from "@/components/layout/PageHeader";

export default function PlaceholderPage({ title, description, eyebrow = "Foundation preview", icon: Icon = Layers, bullets = [], next }) {
  return (
    <>
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        icon={Icon}
        actions={
          <Link
            to="/ui-kit"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-ink/70 transition-colors hover:border-slate-300 hover:text-ink"
          >
            Component kit
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <EmptyState
            variant="search"
            title={`${title} is scaffolded`}
            description="The route, layout and design language are in place. Wire this screen to its API module when the backend lands."
          />
        </Card>

        <Card className="p-5">
          <p className="font-heading text-[13px] font-semibold tracking-tight text-ink">What lands here</p>
          <ul className="mt-3 space-y-2.5">
            {(bullets.length ? bullets : ["Primary list or working surface", "Filters, empty and loading states", "Role-aware actions and audit trail"]).map((bullet) => (
              <li key={bullet} className="flex gap-2 text-[12.5px] leading-relaxed text-ink/60">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gradient-to-br from-brand to-aqua" />
                {bullet}
              </li>
            ))}
          </ul>
          {next && (
            <p className="mt-4 rounded-xl border border-brand/15 bg-brand/5 px-3 py-2 text-[11.5px] leading-relaxed text-brand">
              {next}
            </p>
          )}
        </Card>
      </div>
    </>
  );
}