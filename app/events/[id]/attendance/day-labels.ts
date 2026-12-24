import * as React from "react";
import { useTranslations } from "next-intl";

import type { EventDay } from "@/lib/api-types";
import { useFormatters } from "@/lib/format";
import { parseLocalDateTime } from "@/lib/utils";

/** What each of an event's days is called: its own date, so days that don't follow each other still read right. */
export function useDayLabels(days: EventDay[]): Map<string, string> {
  const t = useTranslations("attendance");
  const fmt = useFormatters();
  return React.useMemo(
    () =>
      new Map(
        days.map((day, index) => [
          day.id,
          t("dayLabel", { number: index + 1, date: fmt.custom(parseLocalDateTime(day.starts_at), { weekday: "short", day: "numeric", month: "short" }) }),
        ]),
      ),
    [days, fmt, t],
  );
}

/** The day to start on: today's when the event is on today, else its last day that has begun, else its first. */
export function currentDay(days: EventDay[], now: number): string {
  const begun = days.filter((day) => parseLocalDateTime(day.date + "T00:00:00").getTime() <= now);
  return (begun.at(-1) ?? days[0]).id;
}
