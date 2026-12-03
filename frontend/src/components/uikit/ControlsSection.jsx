import { useState } from "react";
import { Copy, Download, Plus, Search, Trash2 } from "lucide-react";
import Avatar from "@/components/kit/Avatar";
import Badge from "@/components/kit/Badge";
import Button from "@/components/kit/Button";
import ProgressBar from "@/components/kit/ProgressBar";
import SearchInput from "@/components/kit/SearchInput";
import Stepper from "@/components/kit/Stepper";
import Tabs from "@/components/kit/Tabs";
import Tooltip from "@/components/kit/Tooltip";

function Row({ label, children }) {
  return (
    <div className="grid gap-2 border-t border-slate-100 py-4 first:border-0 first:pt-0 sm:grid-cols-[150px_1fr] sm:items-center">
      <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink/35">{label}</p>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export default function ControlsSection() {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");

  return (
    <div>
      <Row label="Button">
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">
          <Trash2 className="size-4" aria-hidden="true" />
          Danger
        </Button>
        <Button loading>Loading</Button>
        <Button disabled>Disabled</Button>
      </Row>

      <Row label="Size">
        <Button size="sm">Small</Button>
        <Button size="md">Medium</Button>
        <Button size="lg">Large</Button>
        <Button size="icon" aria-label="Add">
          <Plus className="size-4" />
        </Button>
      </Row>

      <Row label="Badge">
        <Badge tone="neutral">Neutral</Badge>
        <Badge tone="brand" dot>
          Brand
        </Badge>
        <Badge tone="info">In progress</Badge>
        <Badge tone="success" dot>
          Resolved
        </Badge>
        <Badge tone="warning">Open</Badge>
        <Badge tone="danger">Rejected</Badge>
        <Badge tone="dark" mono>
          SR-1042
        </Badge>
      </Row>

      <Row label="Search">
        <SearchInput value={query} onChange={setQuery} placeholder="Search products…" kbd="⌘K" className="w-64" />
        <span className="font-mono text-[11px] text-ink/35">value: {query || "—"}</span>
      </Row>

      <Row label="Tabs">
        <Tabs
          id="kit-tabs"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "all", label: "All", icon: Search },
            { value: "open", label: "Open" },
            { value: "closed", label: "Closed" },
          ]}
        />
        <Tabs
          id="kit-underline"
          variant="underline"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "all", label: "Overview" },
            { value: "open", label: "Activity" },
            { value: "closed", label: "History" },
          ]}
        />
      </Row>

      <Row label="Stepper">
        <div className="w-full">
          <Stepper
            current={2}
            steps={[
              { label: "Company profile", description: "Legal entity" },
              { label: "Documents", description: "Compliance set" },
              { label: "Product training", description: "Modules" },
              { label: "First order", description: "Activation" },
            ]}
          />
        </div>
      </Row>

      <Row label="Progress">
        <div className="w-full max-w-sm space-y-3">
          <ProgressBar value={68} label="Onboarding" showValue />
          <ProgressBar value={34} size="sm" />
        </div>
      </Row>

      <Row label="Avatar">
        <Avatar name="Ananya Rao" size="sm" />
        <Avatar name="Dr. Vikram Shah" size="md" />
        <Avatar name="Sneha Iyer" size="lg" tone="ink" />
      </Row>

      <Row label="Tooltip">
        <Tooltip label="Copied to clipboard">
          <Button variant="secondary" size="sm">
            <Copy className="size-3.5" aria-hidden="true" />
            Hover me
          </Button>
        </Tooltip>
        <Tooltip label="Export as CSV" side="bottom">
          <Button variant="secondary" size="icon" aria-label="Export">
            <Download className="size-4" />
          </Button>
        </Tooltip>
      </Row>
    </div>
  );
}