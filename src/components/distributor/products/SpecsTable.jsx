export default function SpecsTable({ specs = [] }) {
  return (
    <dl className="divide-y divide-slate-100">
      {specs.map((spec) => (
        <div key={spec.label} className="flex items-baseline justify-between gap-4 py-2.5">
          <dt className="text-[12px] text-ink/45">{spec.label}</dt>
          <dd className="text-right text-[12.5px] font-medium text-ink/85">{spec.value}</dd>
        </div>
      ))}
    </dl>
  );
}