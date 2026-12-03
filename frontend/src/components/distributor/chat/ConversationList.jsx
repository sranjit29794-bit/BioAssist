import { MessageSquarePlus, X } from "lucide-react";
import SearchInput from "@/components/kit/SearchInput";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function ConversationList({
  conversations,
  activeId,
  onSelect,
  onNew,
  search,
  onSearch,
  onClose,
  className,
}) {
  return (
    <aside className={cn("flex flex-col bg-white", className)}>
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-3">
        <p className="font-heading text-[12px] font-semibold uppercase tracking-[0.1em] text-ink/45">
          Conversations
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close conversations"
          className="flex size-7 items-center justify-center rounded-lg text-ink/40 hover:bg-slate-100 lg:hidden"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="space-y-2 px-3 py-3">
        <button
          type="button"
          onClick={onNew}
          className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-brand/25 bg-brand/5 text-[12.5px] font-medium text-brand transition-colors hover:bg-brand/10"
        >
          <MessageSquarePlus className="size-4" aria-hidden="true" />
          New chat
        </button>
        <SearchInput value={search} onChange={onSearch} placeholder="Search chats…" />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {conversations.length === 0 ? (
          <p className="px-2 py-6 text-center text-[11.5px] text-ink/35">No conversations yet.</p>
        ) : (
          <ul className="space-y-0.5">
            {conversations.map((conversation) => {
              const active = conversation.id === activeId;
              return (
                <li key={conversation.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(conversation.id)}
                    className={cn(
                      "w-full rounded-xl px-2.5 py-2 text-left transition-colors",
                      active ? "bg-brand/10" : "hover:bg-slate-50"
                    )}
                  >
                    <p
                      className={cn(
                        "truncate text-[12.5px] font-medium",
                        active ? "text-brand" : "text-ink/80"
                      )}
                    >
                      {conversation.title}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-ink/35">
                      <span className="truncate">{conversation.preview || "No messages yet"}</span>
                    </p>
                    <p className="mt-0.5 font-mono text-[9.5px] uppercase tracking-wide text-ink/25">
                      {relativeTime(conversation.updated_at)}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}