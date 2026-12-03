import { useState } from "react";
import { ArrowUpRight, Sparkles } from "lucide-react";

export default function HeroCard({ firstName, greeting, statusLine, onAsk }) {
  const [value, setValue] = useState("");

  return (
    <section className="relative overflow-hidden rounded-2xl bg-ink p-6 text-white shadow-lift sm:p-7 lg:col-span-8">
      <div className="hex-grid absolute inset-0 opacity-70" aria-hidden="true" />
      <div className="absolute -right-16 -top-24 size-72 rounded-full bg-aqua/25 blur-3xl" aria-hidden="true" />
      <div className="absolute -bottom-24 -left-10 size-64 rounded-full bg-mint/15 blur-3xl" aria-hidden="true" />

      <div className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-aqua">
          <Sparkles className="size-3" aria-hidden="true" />
          BioAssist AI
        </span>

        <h1 className="mt-4 font-heading text-[26px] font-semibold leading-tight tracking-tight sm:text-[32px]">
          {greeting}, {firstName}
        </h1>
        <p className="mt-1.5 text-[13px] text-white/60">{statusLine}</p>

        <form
          className="mt-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!value.trim()) return;
            onAsk(value.trim());
            setValue("");
          }}
        >
          <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 p-1.5 backdrop-blur">
            <input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="Ask the AI assistant about a product, document or install step…"
              aria-label="Ask the AI assistant"
              className="h-11 min-w-0 flex-1 bg-transparent px-3 text-[13.5px] text-white placeholder:text-white/40 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3.5 text-[13px] font-semibold text-ink transition-colors hover:bg-aqua"
            >
              Ask
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </form>

        <p className="mt-2 text-[11px] text-white/35">
          Answers come only from approved Biorad Medisys documents.
        </p>
      </div>
    </section>
  );
}