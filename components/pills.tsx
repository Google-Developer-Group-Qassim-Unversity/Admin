"use client";

import * as React from "react";

import { Count } from "@/components/najdi";
import { cn } from "@/lib/utils";

export interface Pill<T extends string> {
  value: T;
  label: React.ReactNode;
  /** Shown when above zero. */
  count?: number;
  /** The count is work waiting on the reader. */
  mine?: boolean;
}

/** What a page is showing, as one row of pills that scrolls sideways when it has to. */
export function Pills<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: Pill<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const row = React.useRef<HTMLDivElement>(null);
  // Keep the chosen pill in sight, for example when a link opened the last one.
  React.useEffect(() => {
    const box = row.current;
    const pill = box?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!box || !pill || box.scrollWidth <= box.clientWidth) return;
    const a = box.getBoundingClientRect();
    const b = pill.getBoundingClientRect();
    if (b.left < a.left || b.right > a.right) box.scrollBy({ left: b.left + b.width / 2 - (a.left + a.width / 2) });
  }, [value]);

  return (
    <div
      ref={row}
      role="tablist"
      aria-label={label}
      className="no-scrollbar -mx-4 -my-1 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0"
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "focus-visible:outline-ring inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-bold whitespace-nowrap transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:h-10",
              active ? "bg-primary text-primary-foreground" : "bg-surface-2 text-ink-2 hover:bg-surface-3",
            )}
          >
            {item.label}
            {item.count ? (
              item.mine ? (
                <Count tone="ochre" className="-me-1.5">{item.count}</Count>
              ) : (
                <span className="tabular text-[13px] font-medium opacity-75">{item.count}</span>
              )
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
