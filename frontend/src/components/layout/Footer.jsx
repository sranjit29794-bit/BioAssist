export default function Footer() {
  return (
    <footer className="border-t border-slate-200/70 bg-white/40">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-1 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="text-[11px] leading-relaxed text-ink/40">
          Prototype — all products, distributors and tickets are fictional (synthetic data).
        </p>
        <p className="font-mono text-[10.5px] text-ink/30">BioAssist AI · v0.1 · foundation build</p>
      </div>
    </footer>
  );
}