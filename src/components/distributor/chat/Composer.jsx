import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import Button from "@/components/kit/Button";
import { cn } from "@/lib/utils";

const LIMIT = 600;

export default function Composer({ onSend, disabled }) {
  const [value, setValue] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(node.scrollHeight, 148)}px`;
  }, [value]);

  const submit = () => {
    const text = value.trim();
    if (!text || disabled) return;
    onSend(text);
    setValue("");
  };

  return (
    <div className="shrink-0 border-t border-slate-200/70 bg-white px-3 py-3 sm:px-4">
      <div className="mx-auto w-full max-w-3xl">
        <div
          className={cn(
            "flex items-end gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 transition-all",
            "focus-within:border-aqua focus-within:ring-4 focus-within:ring-aqua/15",
            disabled && "opacity-80"
          )}
        >
          <textarea
            ref={ref}
            rows={1}
            value={value}
            maxLength={LIMIT}
            disabled={disabled}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            placeholder="Ask about a product, a document or an installation step…"
            aria-label="Ask BioAssist"
            className="max-h-[148px] min-h-[38px] flex-1 resize-none bg-transparent py-1.5 text-[13.5px] leading-relaxed text-ink placeholder:text-ink/35 focus:outline-none"
          />
          <Button
            size="icon"
            onClick={submit}
            disabled={disabled || !value.trim()}
            aria-label="Send question"
            className="size-9 shrink-0 rounded-xl"
          >
            <ArrowUp className="size-4" aria-hidden="true" />
          </Button>
        </div>
        <div className="mt-1.5 flex items-center justify-end gap-3 px-1 sm:justify-between">
          <p className="hidden text-[10.5px] text-ink/35 sm:block">
            Enter to send · Shift+Enter for a new line · answers come only from approved documents
          </p>
          <p className="shrink-0 font-mono text-[10.5px] tabular text-ink/30">
            {value.length}/{LIMIT}
          </p>
        </div>
      </div>
    </div>
  );
}