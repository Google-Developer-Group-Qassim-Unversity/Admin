"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

type Option = { value: string; label: React.ReactNode; icon?: LucideIcon; disabled?: boolean };

/**
 * A row of mutually exclusive choices that are all visible at once - the
 * touch-friendly stand-in for a small dropdown. Renders as a radio group so
 * arrow keys and screen readers treat it as one control.
 */
export function SegmentedControl({
  label,
  value,
  onValueChange,
  options,
  disabled,
  className,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: Option[];
  disabled?: boolean;
  className?: string;
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: React.KeyboardEvent, index: number) {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    const step = e.key === forward || e.key === "ArrowDown" ? 1 : e.key === back || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    let next = index;
    do next = (next + step + options.length) % options.length;
    while (options[next].disabled && next !== index);
    onValueChange(options[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("bg-surface-3 dark:bg-surface-2 flex w-full gap-0.5 rounded-2xl p-1", disabled && "opacity-60", className)}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            // With nothing chosen yet, the first option that can be takes the tab stop.
            tabIndex={selected || (index === options.findIndex((o) => !o.disabled) && !options.some((o) => o.value === value)) ? 0 : -1}
            disabled={disabled || option.disabled}
            onClick={() => onValueChange(option.value)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={cn(
              "focus-visible:outline-ring flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-bold transition-[background-color,color] outline-none focus-visible:outline-2 focus-visible:outline-offset-2",
              selected ? "bg-card dark:bg-surface-3 text-foreground" : "text-ink-2 enabled:hover:text-foreground",
              option.disabled && "cursor-not-allowed line-through opacity-50",
            )}
          >
            {Icon ? <Icon className="size-4 shrink-0" /> : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
