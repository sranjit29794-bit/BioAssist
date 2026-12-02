import { useState } from "react";
import { Command, Inbox, Plus } from "lucide-react";
import Button from "@/components/kit/Button";
import ChatMessage from "@/components/kit/ChatMessage";
import CommandPalette from "@/components/kit/CommandPalette";
import ConfirmDialog from "@/components/kit/ConfirmDialog";
import EmptyState from "@/components/kit/EmptyState";
import FileDropzone from "@/components/kit/FileDropzone";
import Modal from "@/components/kit/Modal";
import Skeleton, { SkeletonText } from "@/components/kit/Skeleton";
import toast from "@/components/kit/toast";

export default function FeedbackSection() {
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [files, setFiles] = useState([]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => setModalOpen(true)}>
          Open modal
        </Button>
        <Button variant="danger" onClick={() => setConfirmOpen(true)}>
          Confirm dialog
        </Button>
        <Button variant="secondary" onClick={() => setPaletteOpen(true)}>
          <Command className="size-4" aria-hidden="true" />
          Command palette
        </Button>
        <Button variant="secondary" onClick={() => toast.success("Saved", "Document added to your file set.")}>
          Success toast
        </Button>
        <Button variant="secondary" onClick={() => toast.error("Upload failed", "The file is larger than 10 MB.")}>
          Error toast
        </Button>
        <Button variant="secondary" onClick={() => toast.info("Mock mode", "Data comes from local samples.")}>
          Info toast
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-card">
          <p className="mb-3 font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink/35">EmptyState</p>
          <EmptyState
            variant="doc"
            title="No documents uploaded"
            description="Add your GST and ISO certificates to unlock ordering."
            action={
              <Button size="sm">
                <Plus className="size-3.5" aria-hidden="true" />
                Upload document
              </Button>
            }
          />
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-card">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink/35">Skeleton</p>
          <SkeletonText lines={3} />
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-card">
          <p className="mb-3 font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink/35">FileDropzone</p>
          <FileDropzone files={files} onFilesChange={setFiles} />
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-card">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink/35">ChatMessage</p>
          <ChatMessage role="user" content="Which analyzer fits a 200-bed hospital?" timestamp="09:41" />
          <ChatMessage
            role="assistant"
            content="The BA-480 is the usual fit: 480 tests/hour and a validated cardiac panel."
            sources={[{ label: "BA-480 User Manual", page: 42 }]}
            timestamp="09:41"
          />
          <ChatMessage role="assistant" pending />
        </div>
      </div>

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Raise a service request"
        description="Modal, with scrollable body and a sticky footer."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => setModalOpen(false)}>
              Create ticket
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-[13px] leading-relaxed text-ink/60">
            Describe the issue in plain language. Include the product SKU and what you already tried.
          </p>
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-[12.5px] text-ink/40">
            Form fields will live here once the ticket screen is wired.
          </div>
          <EmptyState variant="default" title="Attachments" description="Optional photos or logs, up to 10 MB each." />
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete this document?"
        description="The distributor will need to upload it again before onboarding can continue. This cannot be undone."
        confirmLabel="Delete document"
        onConfirm={() => {
          setConfirmOpen(false);
          toast.success("Document deleted");
        }}
      />

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={[
          { id: "1", group: "Distributor Portal", label: "Dashboard", onSelect: () => setPaletteOpen(false) },
          { id: "2", group: "Distributor Portal", label: "AI Assistant", onSelect: () => setPaletteOpen(false) },
          { id: "3", group: "Actions", label: "Raise a service request", icon: Inbox, onSelect: () => setPaletteOpen(false) },
        ]}
      />
    </div>
  );
}