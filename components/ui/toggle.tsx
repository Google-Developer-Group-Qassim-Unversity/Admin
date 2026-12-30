"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";

import { Count } from "@/components/gdg";
import { FOCUS } from "@/components/ui/styles";
import { useGlide } from "@/hooks/use-glide";
import { cn } from "@/lib/utils";

export interface ToggleOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  icon?: LucideIcon;
  /** How many there are of it. Zero isn't shown. */
  count?: number;
  /** The count is work waiting on the reader. */
  mine?: boolean;
  disabled?: boolean;
}

/**
 * A few choices, all in sight, one of them on: a filter over the same data, or
 * a small setting. It never changes what a click elsewhere does. More than
 * about five choices is a Select; different views of a thing are Tabs.
 *
 * It is a radio group, so the arrow keys move through it. `fit` keeps it as
 * wide as its words instead of filling the line. `stack` puts long choices one
 * above the other on a phone.
 */
export function Toggle<T extends string>({
  label,
  value,
  onValueChange,
  options,
  disabled,
  fit = false,
  stack = false,
  size = "default",
  className,
}: {
  label: string;
  value: T | "";
  onValueChange: (value: T) => void;
  options: readonly ToggleOption<T>[];
  disabled?: boolean;
  fit?: boolean;
  stack?: boolean;
  size?: "default" | "sm";
  className?: string;
}) {
  const row = useGlide('[aria-checked="true"]');
  const chosen = options.some((o) => o.value === value);
  const first = options.findIndex((o) => !o.disabled);

  function onKeyDown(e: React.KeyboardEvent, index: number) {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const step = e.key === (rtl ? "ArrowLeft" : "ArrowRight") || e.key === "ArrowDown" ? 1 : e.key === (rtl ? "ArrowRight" : "ArrowLeft") || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    let next = index;
    do next = (next + step + options.length) % options.length;
    while (options[next].disabled && next !== index);
    onValueChange(options[next].value);
    row.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  }

  return (
    <div
      ref={row}
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      data-slot="toggle"
      className={cn(
        "bg-surface-3 dark:bg-surface-2 no-scrollbar group/toggle relative isolate flex max-w-full gap-0.5 overflow-x-auto overscroll-x-contain rounded-lg p-1",
        fit ? "w-fit" : "w-full",
        stack && "max-sm:flex-col",
        className,
      )}
    >
      {/* The white tile under the chosen one slides to the next. */}
      <span
        aria-hidden="true"
        className="bg-card dark:bg-line-strong in-data-[tone=yellow]:bg-white absolute top-0 left-0 -z-10 hidden h-(--glide-h) w-(--glide-w) translate-x-(--glide-x) translate-y-(--glide-y) rounded-[11px] shadow-[var(--e1)] group-data-glide/toggle:block group-data-[glide=ready]/toggle:transition-[translate,width,height] group-data-[glide=ready]/toggle:duration-200 group-data-[glide=ready]/toggle:ease-out motion-reduce:transition-none!"
      />
      {options.map((option, index) => {
        const on = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={on}
            // With nothing chosen yet, the first option that can be takes the tab stop.
            tabIndex={on || (!chosen && index === first) ? 0 : -1}
            disabled={disabled || option.disabled}
            onClick={() => onValueChange(option.value)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={cn(
              FOCUS,
              "flex cursor-pointer items-center justify-center gap-1.5 rounded-[11px] font-bold whitespace-nowrap transition-colors duration-150 select-none focus-visible:-outline-offset-2 disabled:cursor-not-allowed",
              size === "sm" ? "min-h-8 px-3 text-[13px] pointer-coarse:min-h-10" : "min-h-9 px-3.5 text-[14px] pointer-coarse:min-h-11",
              fit ? "shrink-0" : "min-w-fit flex-1",
              on ? "text-foreground" : "text-ink-2 enabled:hover:text-foreground enabled:hover:bg-card/55",
              option.disabled && "line-through opacity-50",
              disabled && "opacity-60",
            )}
          >
            {Icon ? <Icon className="size-4 shrink-0" aria-hidden="true" /> : null}
            {option.label}
            {option.count ? (
              option.mine ? <Count tone="yellow" className="-me-1">{option.count}</Count> : <span className="text-ink-3 tabular text-[13px] font-medium">{option.count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
