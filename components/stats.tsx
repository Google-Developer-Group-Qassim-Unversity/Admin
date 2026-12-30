import type { FloodTone } from "@/components/flood-card";
import { cn } from "@/lib/utils";

export interface Stat {
  key: string;
  label: React.ReactNode;
  /** Already written for the reader (`fmt.number`). */
  value: React.ReactNode;
  note?: React.ReactNode;
  tone?: FloodTone;
}

/** A few large numbers about one thing, side by side, each behind a stroke of colour. Never inside the table they count. */
export function Stats({ items, className }: { items: Stat[]; className?: string }) {
  return (
    <div className="@container">
      <dl className={cn("grid grid-cols-2 gap-x-6 gap-y-5 @min-[640px]:auto-cols-fr @min-[640px]:grid-flow-col @min-[640px]:grid-cols-none", className)}>
        {items.map((s) => (
          <div key={s.key} className="relative flex flex-col-reverse justify-end ps-4">
            <span aria-hidden="true" className="absolute inset-y-1 start-0 w-1 rounded-full" style={{ background: `var(--st-${s.tone ?? "blue"})` }} />
            {s.note ? <dd className="text-ink-3 text-[13px]">{s.note}</dd> : null}
            <dt className="text-ink-2 text-[14px]">{s.label}</dt>
            <dd className="tabular text-[30px] leading-tight font-black sm:text-[34px]">{s.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
