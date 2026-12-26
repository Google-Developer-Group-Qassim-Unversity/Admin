"use client";

import * as React from "react";
import { format, set } from "date-fns";
import { ar, enGB } from "date-fns/locale";
import { ClockIcon } from "lucide-react";
import { useLocale } from "next-intl";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const STEP_MINUTES = 15;

/** Every step of the day as "HH:mm", plus `current` when it falls between two, so 10:07 stays 10:07. */
function timesOfDay(current: string): string[] {
  const times = Array.from({ length: (24 * 60) / STEP_MINUTES }, (_, i) => {
    const minutes = i * STEP_MINUTES;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  });
  return !current || times.includes(current) ? times : [...times, current].sort();
}

/** An hour of the day ("18:00"), said in the reader's language ("6:00 م"). */
export function TimeSelect({
  value,
  onChange,
  label,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  disabled?: boolean;
}) {
  const times = React.useMemo(() => timesOfDay(value), [value]);
  const locale = useLocale() === "ar" ? ar : enGB;
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger aria-label={label} className="tabular w-full">
        <span className="flex min-w-0 items-center gap-2">
          <ClockIcon className="text-ink-3 size-4 shrink-0 max-[380px]:hidden" aria-hidden="true" />
          <SelectValue placeholder="--:--" />
        </span>
      </SelectTrigger>
      <SelectContent className="tabular max-h-60 min-w-(--radix-select-trigger-width)">
        {times.map((time) => {
          const [hours, minutes] = time.split(":").map(Number);
          return (
            <SelectItem key={time} value={time}>
              {format(set(new Date(), { hours, minutes }), "h:mm a", { locale })}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
