import { ArrowUpRight, ShieldCheck, Sparkles } from "lucide-react";

const EXAMPLES = [
  { tag: "Imaging", question: "What throughput does the NovaScan XR-200 handle?" },
  { tag: "Chemistry", question: "How often should I calibrate the BA-480?" },
  { tag: "Onboarding", question: "Which documents do I need for KYC onboarding?" },
  { tag: "Hematology", question: "What is in the BH-90 installation checklist?" },
];

export default function ChatEmptyState({ firstName = "there", greeting = "Good morning", onAsk }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col justify-center py-6">
      <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-brand/20 bg-brand/5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-brand">
        <Sparkles className="size-3" aria-hidden="true" />
        BioAssist AI
      </span>
      <h2 className="mt-4 font-heading text-[26px] font-semibold leading-tight tracking-tight text-ink sm:text-[32px]">
        {greeting}, {firstName}.
        <br />
        <span className="text-ink/45">What can I help you with?</span>
      </h2>

      <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
        {EXAMPLES.map((example) => (
          <button
            key={example.question}
            type="button"
            onClick={() => onAsk(example.question)}
            className="group rounded-2xl border border-slate-200/80 bg-white p-3.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-lift"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-brand/70">
                {example.tag}
              </span>
              <ArrowUpRight className="size-3.5 shrink-0 text-ink/25 transition-colors group-hover:text-brand" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-[13px] font-medium leading-snug text-ink/80">{example.question}</p>
          </button>
        ))}
      </div>

      <p className="mt-5 flex items-center gap-1.5 text-[11.5px] text-ink/40">
        <ShieldCheck className="size-3.5 text-brand/60" aria-hidden="true" />
        Answers come only from approved Biorad Medisys documents.
      </p>
    </div>
  );
}