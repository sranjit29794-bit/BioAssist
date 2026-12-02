import Badge from "@/components/kit/Badge";

const MAP = {
  open: { label: "Open", tone: "warning" },
  in_progress: { label: "In progress", tone: "info" },
  resolved: { label: "Resolved", tone: "success" },
  done: { label: "Done", tone: "success" },
  not_started: { label: "Not started", tone: "neutral" },
  complete: { label: "Complete", tone: "success" },
  incomplete: { label: "Incomplete", tone: "danger" },
};

export default function TicketStatusBadge({ status, className }) {
  const entry = MAP[status] || { label: String(status || "—").replaceAll("_", " "), tone: "neutral" };
  return (
    <Badge tone={entry.tone} dot className={className}>
      {entry.label}
    </Badge>
  );
}