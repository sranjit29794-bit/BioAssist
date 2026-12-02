import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Card } from "@/components/kit/Card";
import ControlsSection from "@/components/uikit/ControlsSection";
import DataSection from "@/components/uikit/DataSection";
import FeedbackSection from "@/components/uikit/FeedbackSection";
import PageHeader from "@/components/layout/PageHeader";
import { useAuth } from "@/context/AuthContext";
import { homeForRole } from "@/lib/session";

function Block({ title, description, children }) {
  return (
    <Card className="p-5">
      <div className="mb-4">
        <h2 className="font-heading text-[15px] font-semibold tracking-tight text-ink">{title}</h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-ink/50">{description}</p>
      </div>
      {children}
    </Card>
  );
}

export default function UiKit() {
  const { user } = useAuth();

  return (
    <>
      <PageHeader
        eyebrow="Developer · hidden route"
        title="Component kit"
        description="Every shared primitive with its real states. This page is the living style guide for the handoff: if a screen needs a control, it comes from here."
        actions={
          <Link
            to={user ? homeForRole(user.role) : "/portal-login"}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] font-medium text-ink/70 transition-colors hover:border-slate-300 hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back to portal
          </Link>
        }
      />

      <div className="space-y-4">
        <Block title="Controls" description="Buttons, badges, search, tabs, stepper, progress, avatar and tooltip.">
          <ControlsSection />
        </Block>

        <Block title="Surfaces and data" description="Cards, stat cards with count-up and sparklines, and a sortable table with skeleton and empty states.">
          <DataSection />
        </Block>

        <Block title="Feedback and flows" description="Modal, confirm dialog, command palette, toasts, empty states, skeletons, uploads and chat messages.">
          <FeedbackSection />
        </Block>
      </div>
    </>
  );
}