"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { tapDay } from "@/lib/days";
import type { CalendarDay } from "@/lib/pipeline-types";

/**
 * Picks days on the calendar, one tap at a time; `tapDay` says what each tap does. A tap past `maxDays` adds
 * nothing: `flash` names the days to flash red and a toast says why.
 */
export function useDayPicker(maxDays: number | null) {
  const t = useTranslations("pipeline.book");
  const [days, setDays] = React.useState<string[]>([]);
  const [flash, setFlash] = React.useState<{ days: string[]; n: number } | null>(null);

  const selected = React.useMemo(() => new Set(days), [days]);

  /** The pick after this tap. Null when it was refused. */
  const onDayClick = (day: CalendarDay): string[] | null => {
    const next = tapDay(days, day.date, maxDays);
    if (next) {
      setDays(next);
    } else {
      setFlash((f) => ({ days: [...days, day.date], n: (f?.n ?? 0) + 1 }));
      toast.error(t("limit", { max: maxDays ?? 0 }), { id: "booking-limit" });
    }
    return next;
  };

  return { days, selected, flash, onDayClick, pick: setDays, reset: () => setDays([]) };
}
