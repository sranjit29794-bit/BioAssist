import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FileText, Sparkles } from "lucide-react";

const QUESTION = "Which chemistry analyzer suits a 200-bed hospital?";
const ANSWER =
  "The BA-480 is the usual fit: 480 tests/hour, 90-sample capacity, and a validated cardiac panel.";
const SOURCE = "BA-480 User Manual · p. 42";

export default function MiniChat() {
  const reduce = useReducedMotion();
  const [typed, setTyped] = useState("");
  const [phase, setPhase] = useState("typing");

  useEffect(() => {
    if (reduce) {
      setTyped(QUESTION);
      setPhase("answered");
      return undefined;
    }

    let cancelled = false;
    let index = 0;
    const timers = [];

    const type = () => {
      if (cancelled) return;
      index += 1;
      setTyped(QUESTION.slice(0, index));
      if (index < QUESTION.length) {
        timers.push(setTimeout(type, 34));
        return;
      }
      timers.push(setTimeout(() => !cancelled && setPhase("thinking"), 420));
      timers.push(setTimeout(() => !cancelled && setPhase("answered"), 1450));
      timers.push(
        setTimeout(() => {
          if (cancelled) return;
          setTyped("");
          setPhase("typing");
          index = 0;
          type();
        }, 8200)
      );
    };

    timers.push(setTimeout(type, 900));
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [reduce]);

  return (
    <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.06] p-4 shadow-[0_24px_70px_-40px_rgba(0,0,0,0.9)] backdrop-blur-xl">
      <div className="flex items-center gap-2 pb-3">
        <span className="flex size-7 items-center justify-center rounded-lg bg-signature">
          <Sparkles className="size-3.5 text-ink" aria-hidden="true" />
        </span>
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/55">
          Ask BioAssist
        </p>
        <span className="ml-auto flex items-center gap-1.5 font-mono text-[10px] text-white/45">
          <span className="size-1.5 rounded-full bg-mint" />
          live demo
        </span>
      </div>

      <div className="rounded-xl rounded-br-sm bg-white/10 px-3.5 py-2.5 text-[13px] leading-relaxed text-white/85">
        {typed}
        <span className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 animate-pulse bg-aqua align-middle" />
      </div>

      <AnimatePresence initial={false}>
        {phase === "thinking" && (
          <motion.div
            key="thinking"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-2 flex items-center gap-1.5 rounded-xl rounded-bl-sm border border-white/10 bg-ink-soft/80 px-3.5 py-3"
          >
            {[0, 1, 2].map((dot) => (
              <span
                key={dot}
                className="size-1.5 animate-pulse rounded-full bg-aqua/80"
                style={{ animationDelay: `${dot * 160}ms` }}
              />
            ))}
          </motion.div>
        )}

        {phase === "answered" && (
          <motion.div
            key="answer"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="mt-2 rounded-xl rounded-bl-sm border border-white/10 bg-ink-soft/80 px-3.5 py-3"
          >
            <p className="text-[13px] leading-relaxed text-white/80">{ANSWER}</p>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-aqua/25 bg-aqua/10 px-2 py-0.5 font-mono text-[10px] text-aqua">
              <FileText className="size-3" aria-hidden="true" />
              {SOURCE}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}