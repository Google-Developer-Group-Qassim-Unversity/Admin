"use client";

import * as React from "react";
import Image from "next/image";
import { useLocale } from "next-intl";

import { ShapeTile, tileColour } from "@/components/shapes";
import type { Event } from "@/lib/api-types";
import { parseLocalDateTime } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { intlLocale } from "@/lib/format";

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
    const dayLongNoYear = new Intl.DateTimeFormat(loc, { weekday: "long", day: "numeric", month: "long" });
    const spanNoYear = new Intl.DateTimeFormat(loc, { weekday: "short", day: "numeric", month: "long" });
    return {
      /** "14 Oct" */
      day: (iso: string) => day.format(parseLocalDateTime(iso)),
      /** "Tuesday 14 October 2026" */
      dayLong: (d: Date) => dayLong.format(d),
      /** "6:00 pm" */
      time: (iso: string) => time.format(parseLocalDateTime(iso)),
      /** "Thu 8 – Fri 9 October", or one day when both fall on it. The year shows when it isn't this one. */
      range: (from: Date, to: Date) => {
        const thisYear = from.getFullYear() === to.getFullYear() && to.getFullYear() === new Date().getFullYear();
        if (from.toDateString() === to.toDateString()) return (thisYear ? dayLongNoYear : dayLong).format(from);
        return (thisYear ? spanNoYear : span).formatRange(from, to);
      },
      /** "Tue" */
      weekday: (iso: string) => weekday.format(parseLocalDateTime(iso)),
    };
  }, [locale]);
}

/** Only absolute http(s) URLs are posters; anything else is a missing image. */
export function posterUrl(event: Pick<Event, "image_url">): string | null {
  return event.image_url?.startsWith("http") ? event.image_url : null;
}

/**
 * An event's picture, always in the 4:5 frame posters are made for. Another
 * shape is shown whole on the department's colour. With no picture, the department's
 * tile takes its place.
 */
export function Poster({
  src,
  seed,
  sizes,
  label,
  large = false,
  className,
}: {
  src: string | null;
  /** Picks the tile for a missing poster; the department, so it stays the same. */
  seed?: number | null;
  sizes: string;
  /** Written on the tile at full size: who the poster is waiting for. */
  label?: React.ReactNode;
  /** Big enough for the department's shape to fill what a square or wide picture leaves. */
  large?: boolean;
  className?: string;
}) {
  if (src && large) {
    return (
      <span style={{ background: tileColour(seed) }} className={cn("relative flex aspect-[4/5] shrink-0 flex-col overflow-hidden", className)}>
        <ShapeTile seed={seed} className="min-h-0 flex-1" />
        <Image src={src} alt="" width={400} height={500} sizes={sizes} className="h-auto max-h-full w-full shrink-0 object-contain" />
      </span>
    );
  }
  if (src) {
    return (
      <span style={{ background: tileColour(seed) }} className={cn("relative grid aspect-[4/5] shrink-0 place-items-center overflow-hidden", className)}>
        <Image src={src} alt="" fill sizes={sizes} className="object-contain" />
      </span>
    );
  }
  return (
    <span className={cn("relative block aspect-[4/5] shrink-0 overflow-hidden", className)}>
      <ShapeTile seed={seed} lifted={Boolean(label)} className="absolute inset-0" />
      {label ? <span className="absolute inset-x-0 bottom-0 bg-white px-1.5 py-1.5 text-center text-[12px] leading-4 font-semibold text-balance text-[#17181c]">{label}</span> : null}
    </span>
  );
}

/** `Poster` at full size, for the grid of events. */
export function EventPoster({
  event,
  sizes,
  label,
  className,
}: {
  event: Pick<Event, "image_url" | "department_id">;
  sizes: string;
  label?: React.ReactNode;
  className?: string;
}) {
  return <Poster src={posterUrl(event)} seed={event.department_id} sizes={sizes} label={label} large className={className} />;
}
