export default function TypingDots() {
  return (
    <span className="flex items-center gap-1.5 py-1" aria-label="BioAssist is typing">
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          className="size-1.5 animate-pulse rounded-full bg-brand/70"
          style={{ animationDelay: `${dot * 160}ms`, animationDuration: "900ms" }}
        />
      ))}
    </span>
  );
}