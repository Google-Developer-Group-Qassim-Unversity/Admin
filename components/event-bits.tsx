"use client";

import * as React from "react";
import Image from "next/image";
import { useLocale } from "next-intl";
import { CalendarDays } from "lucide-react";

import type { DoorTone } from "@/components/najdi";
import { EVENT_LIFECYCLE_TONE, type Urgency } from "@/components/status-badge";
import type { Event } from "@/lib/api-types";
import { resolveLifecycleState } from "@/lib/event-lifecycle";
import { parseLocalDateTime } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { intlLocale } from "@/lib/format";

/**
 * An event's colour, bound strictly to its lifecycle state:
 *   - draft / ended / cancelled: grey
 *   - upcoming: blue
 *   - live: red, as in every live indicator
 */
export function eventTone(
  event: Pick<Event, "status" | "phase" | "start_datetime" | "end_datetime">,
  now = Date.now(),
): DoorTone {
  return EVENT_LIFECYCLE_TONE[resolveLifecycleState(event, now)];
}

/** The tone an urgency reads as; a step with no urgency is grey. */
export function urgencyTone(urgency: Urgency | null): DoorTone {
  switch (urgency) {
    case "waiting":
      return "ochre";
    case "overdue":
      return "madder";
    case "info":
      return "indigo";
    case "done":
      return "green";
    default:
      return "umber";
  }
}

/** The event's department in the reader's language, or null for a club-wide event. */
export function useDepartmentName() {
  const locale = useLocale();
  return React.useCallback(
    (event: Pick<Event, "department_id" | "department_name" | "department_ar_name">) =>
      event.department_id == null && !event.department_name
        ? null
        : locale === "ar"
          ? (event.department_ar_name ?? event.department_name ?? null)
          : (event.department_name ?? event.department_ar_name ?? null),
    [locale],
  );
}

/**
 * Dates in the reader's language: Gregorian calendar and the interface's own
 * digits, matching the rest of the console.
 */
export function useEventDates() {
  const locale = useLocale();
  return React.useMemo(() => {
    const loc = intlLocale(locale);
    const day = new Intl.DateTimeFormat(loc, { day: "numeric", month: "short" });
    const dayLong = new Intl.DateTimeFormat(loc, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const time = new Intl.DateTimeFormat(loc, { hour: "numeric", minute: "2-digit" });
    const weekday = new Intl.DateTimeFormat(loc, { weekday: "short" });
    const span = new Intl.DateTimeFormat(loc, { weekday: "short", day: "numeric", month: "long", year: "numeric" });
    return {
      /** "14 Oct" */
      day: (iso: string) => day.format(parseLocalDateTime(iso)),
      /** "Tuesday 14 October 2026" */
      dayLong: (d: Date) => dayLong.format(d),
      /** "6:00 pm" */
      time: (iso: string) => time.format(parseLocalDateTime(iso)),
      /** "Thu 8 – Fri 9 October 2026", or one day when both fall on it. */
      range: (from: Date, to: Date) => (from.toDateString() === to.toDateString() ? dayLong.format(from) : span.formatRange(from, to)),
      /** "Tue" */
      weekday: (iso: string) => weekday.format(parseLocalDateTime(iso)),
    };
  }, [locale]);
}

/** Only absolute http(s) URLs are posters; anything else is a missing image. */
export function posterUrl(event: Pick<Event, "image_url">): string | null {
  return event.image_url?.startsWith("http") ? event.image_url : null;
}

// Red is left out: beside an event it means "live".
const NO_POSTER = ["bg-blue-soft text-blue-ink", "bg-green-soft text-green-ink", "bg-yellow-soft text-yellow-ink"];

/**
 * An event's picture, always in the 4:5 frame posters are made for. Another
 * shape is shown whole over a blurred copy of itself; with no picture, a tile
 * takes its place in a colour that stays the same for each department.
 */
export function EventPoster({
  event,
  sizes,
  iconClassName = "size-6",
  className,
}: {
  event: Pick<Event, "image_url" | "department_id">;
  sizes: string;
  iconClassName?: string;
  className?: string;
}) {
  const url = posterUrl(event);
  return (
    <span
      className={cn(
        "relative grid aspect-[4/5] shrink-0 place-items-center overflow-hidden",
        url ? "bg-surface-2" : event.department_id == null ? "bg-surface-2 text-ink-3" : NO_POSTER[event.department_id % NO_POSTER.length],
        className,
      )}
    >
      {url ? (
        <>
          <Image src={url} alt="" fill sizes="64px" className="scale-125 object-cover blur-lg" />
          <Image src={url} alt="" fill sizes={sizes} className="object-contain" />
        </>
      ) : (
        <CalendarDays className={iconClassName} strokeWidth={1.75} aria-hidden="true" />
      )}
    </span>
  );
}

/** The poster at list size, leading a row. */
export function EventThumb({ event, className }: { event: Event; className?: string }) {
  return <EventPoster event={event} sizes="48px" iconClassName="size-[18px]" className={cn("w-9 rounded-[10px]", className)} />;
}
