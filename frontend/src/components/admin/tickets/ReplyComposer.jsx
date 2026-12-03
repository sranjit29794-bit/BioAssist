import { useState } from "react";
import { Send } from "lucide-react";
import Button from "@/components/kit/Button";

export default function ReplyComposer({ author, onSend }) {
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async () => {
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await onSend(text);
      setBody("");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="border-t border-slate-100 bg-slate-50/40 px-5 py-4">
      <textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
            event.preventDefault();
            submit();
          }
        }}
        rows={3}
        placeholder="Write a reply the distributor will see in their thread…"
        className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12.5px] leading-relaxed text-ink placeholder:text-ink/35 focus:border-aqua focus:outline-none focus:ring-4 focus:ring-aqua/15"
      />

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10.5px] text-ink/40">
          Replying as <span className="font-medium text-ink/60">{author}</span> · ⌘↵ to send
        </p>
        <Button size="sm" onClick={submit} loading={sending} disabled={!body.trim()}>
          <Send className="size-3.5" aria-hidden="true" />
          Send reply
        </Button>
      </div>
    </div>
  );
}