import { motion, useReducedMotion } from "framer-motion";
import { BookOpenCheck, ClipboardCheck, Headset } from "lucide-react";
import LogoMark from "@/components/brand/LogoMark";
import MiniChat from "@/components/login/MiniChat";

const FEATURES = [
  {
    icon: BookOpenCheck,
    title: "Answers grounded in approved manuals",
    body: "Every reply cites the exact page of the current Biorad Medisys documentation.",
  },
  {
    icon: ClipboardCheck,
    title: "Guided onboarding and document checks",
    body: "See what is missing before you submit, not after the review comes back.",
  },
  {
    icon: Headset,
    title: "Track every service request",
    body: "One thread from first report to closed ticket, with a status you can trust.",
  },
];

export default function BrandPanel() {
  const reduce = useReducedMotion();

  return (
    <section className="relative hidden min-h-screen overflow-hidden bg-ink px-10 py-12 text-white lg:flex lg:flex-col xl:px-16">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <motion.div
          className="absolute -left-40 -top-32 size-[560px] rounded-full blur-[110px]"
          style={{
            background:
              "radial-gradient(circle, rgba(14,116,144,0.70) 0%, rgba(14,116,144,0) 70%)",
          }}
          animate={reduce ? undefined : { scale: [1, 1.12, 1], opacity: [0.75, 1, 0.75] }}
          transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -bottom-40 right-[-12%] size-[520px] rounded-full blur-[120px]"
          style={{
            background:
              "radial-gradient(circle, rgba(34,211,238,0.38) 0%, rgba(34,211,238,0) 70%)",
          }}
          animate={reduce ? undefined : { scale: [1.08, 1, 1.08], opacity: [0.6, 0.95, 0.6] }}
          transition={{ duration: 19, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute left-1/3 top-1/2 size-[420px] rounded-full blur-[130px]"
          style={{
            background:
              "radial-gradient(circle, rgba(52,211,153,0.26) 0%, rgba(52,211,153,0) 70%)",
          }}
          animate={reduce ? undefined : { x: [0, 40, 0], opacity: [0.5, 0.8, 0.5] }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
        />
        <div className="hex-grid absolute inset-0 opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/35 to-transparent" />
      </div>

      <div className="relative z-10 flex flex-1 flex-col justify-between gap-10">
        <div className="flex items-center gap-3">
          <LogoMark className="size-11" />
          <div>
            <p className="font-heading text-[17px] font-semibold tracking-tight">BioAssist AI</p>
            <p className="text-[11px] uppercase tracking-[0.18em] text-white/40">
              Biorad Medisys
            </p>
          </div>
        </div>

        <div className="max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/60">
            <span className="size-1.5 rounded-full bg-mint" />
            Distributor support system
          </span>

          <h1 className="mt-6 font-heading text-[clamp(2rem,3.4vw,3.1rem)] font-semibold leading-[1.08] tracking-tight">
            Faster answers for{" "}
            <span className="text-signature">Biorad Medisys distributors.</span>
          </h1>

          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/55">
            One place for product intelligence, onboarding paperwork and service
            escalations, built on the manuals your team already approved.
          </p>

          <ul className="mt-9 space-y-3">
            {FEATURES.map(({ icon: Icon, title, body }, index) => (
              <motion.li
                key={title}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.12 * index, ease: [0.22, 1, 0.36, 1] }}
                className="flex gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5 backdrop-blur-sm"
              >
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-signature/15 ring-1 ring-inset ring-aqua/20">
                  <Icon className="size-4 text-aqua" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[13.5px] font-medium text-white/90">{title}</p>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-white/45">{body}</p>
                </div>
              </motion.li>
            ))}
          </ul>
        </div>

        <div className="flex items-end justify-between gap-6">
          <MiniChat />
          <p className="hidden max-w-[9rem] font-mono text-[10px] leading-relaxed text-white/25 xl:block">
            Prototype build · synthetic data only
          </p>
        </div>
      </div>
    </section>
  );
}