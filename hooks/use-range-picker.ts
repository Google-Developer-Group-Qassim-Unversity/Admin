"use client";

import * as React from "react";
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import type { CalendarDay } from "@/lib/pipeline-types";

const ISO = "yyyy-MM-dd";
const shift = (iso: string, by: number) => format(addDays(parseISO(iso), by), ISO);

/**
 * Picks a run of days on the calendar, one tap per day. A tap on a free day
 * adds it (and any days between it and the pick, since a booking is one run);
 * a tap on a picked day drops it and every day after it. A tap that would run
 * past `maxDays` adds nothing: `flash` names the days to flash red and a
 * toast says why. A tap across a day that cannot be picked starts a new run.
 */
export function useRangePicker(maxDays: number | null, isSelectable?: (day: CalendarDay) => boolean) {
  const t = useTranslations("pipeline.book");
  const [start, setStart] = React.useState<string | null>(null);
  const [end, setEnd] = React.useState<string | null>(null);
  const [flash, setFlash] = React.useState<{ days: string[]; n: number } | null>(null);

  const selected = React.useMemo(() => {
    const days = new Set<string>();
    if (!start || !end) return days;
    for (let d = start; d <= end; d = shift(d, 1)) days.add(d);
    return days;
  }, [start, end]);

  const onDayClick = (day: CalendarDay, days: ReadonlyMap<string, CalendarDay>) => {
    if (!start || !end) {
      setStart(day.date);
      setEnd(day.date);
      return;
    }
    if (selected.has(day.date)) {
      if (day.date === start) {
        // The first day: drop it alone, or clear the pick if it was the only one.
        if (start === end) {
          setStart(null);
          setEnd(null);
        } else {
          setStart(shift(start, 1));
        }
      } else {
        setEnd(shift(day.date, -1));
      }
      return;
    }
    const [from, to] = day.date < start ? [day.date, end] : [start, day.date];
    if (maxDays !== null && differenceInCalendarDays(parseISO(to), parseISO(from)) + 1 > maxDays) {
      setFlash((f) => ({ days: [...selected, day.date], n: (f?.n ?? 0) + 1 }));
      toast.error(t("limit", { max: maxDays }), { id: "booking-limit" });
      return;
    }
    for (let d = from; d <= to; d = shift(d, 1)) {
      const between = days.get(d);
      if (!between || (isSelectable && !isSelectable(between))) {
        setStart(day.date);
        setEnd(day.date);
        return;
      }
    }
    setStart(from);
    setEnd(to);
  };

  const reset = () => {
    setStart(null);
    setEnd(null);
  };

  const pick = (date: string) => {
    setStart(date);
    setEnd(date);
  };

  return { start, end, selected, flash, onDayClick, pick, reset };
}
