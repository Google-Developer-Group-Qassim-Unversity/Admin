"use client";

import * as React from "react";
import Image from "next/image";
import { useLocale } from "next-intl";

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

/** Flat shapes from the club's posters, one per department, as a pale ghost where a poster will be. */
const GHOSTS: { color: string; art: React.ReactNode }[] = [
  { color: "blue", art: <path d="M74 92 34 134l40 42M126 92l40 42-40 42" stroke="currentColor" strokeWidth="22" fill="none" strokeLinecap="round" strokeLinejoin="round" /> },
  {
    color: "green",
    art: (
      <g fill="currentColor">
        <rect x="26" y="150" width="30" height="74" rx="15" />
        <rect x="66" y="112" width="30" height="112" rx="15" />
        <rect x="106" y="134" width="30" height="90" rx="15" />
        <rect x="146" y="70" width="30" height="154" rx="15" />
        <circle cx="161" cy="42" r="13" />
      </g>
    ),
  },
  { color: "yellow", art: <path d="M-10 170C40 190 60 80 92 96s10 88-20 76 20-96 56-80 14 84-14 74 30-70 96-60" stroke="currentColor" strokeWidth="19" fill="none" /> },
  { color: "red", art: <path d="M100 52q9 66 78 78-69 12-78 78-9-66-78-78 69-12 78-78z" fill="currentColor" /> },
];

/** The pale drawing that stands where a picture will be. The same number always gives the same one. In dark it keeps its full colour: a faded yellow is mud. */
export function Ghost({ seed, lifted = false, className }: { seed?: number | null; /** Leaves the bottom free for a label. */ lifted?: boolean; className?: string }) {
  const ghost = GHOSTS[Math.abs(seed ?? 0) % GHOSTS.length];
  const color = `var(--st-${ghost.color})`;
  return (
    <span aria-hidden="true" className={cn("block overflow-hidden", className)} style={{ color, background: `color-mix(in srgb, ${color} var(--ghost-mix), var(--ghost))` }}>
      <svg viewBox="0 0 200 250" preserveAspectRatio="xMidYMid slice" className={cn("size-full dark:opacity-100", lifted ? "opacity-50" : "opacity-85")}>
        <g transform={lifted ? "translate(22 -6) scale(.78)" : undefined}>{ghost.art}</g>
      </svg>
    </span>
  );
}

/**
 * An event's picture, always in the 4:5 frame posters are made for. Another
 * shape is shown whole over a blurred copy of itself. With no picture, a pale
 * drawing takes its place, so nobody reads it as a poster.
 */
export function Poster({
  src,
  seed,
  sizes,
  label,
  labelClassName,
  className,
}: {
  src: string | null;
  /** Picks the drawing for a missing poster; the department, so it stays the same. */
  seed?: number | null;
  sizes: string;
  /** Written on the drawing at full size: who the poster is waiting for. */
  label?: React.ReactNode;
  labelClassName?: string;
  className?: string;
}) {
  if (src) {
    return (
      <span className={cn("bg-surface-2 relative grid aspect-[4/5] shrink-0 place-items-center overflow-hidden", className)}>
        <Image src={src} alt="" fill sizes="64px" className="scale-125 object-cover blur-lg" />
        <Image src={src} alt="" fill sizes={sizes} className="object-contain" />
      </span>
    );
  }
  return (
    <span className={cn("relative block aspect-[4/5] shrink-0 overflow-hidden", className)}>
      <Ghost seed={seed} lifted={Boolean(label)} className="absolute inset-0" />
      {label ? <span className={cn("bg-card absolute inset-x-2 bottom-2 rounded-full px-1.5 py-1 text-center text-[12px] leading-4 font-bold text-balance shadow-[var(--e1)]", labelClassName)}>{label}</span> : null}
    </span>
  );
}

/** `Poster` for an event. */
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
  return <Poster src={posterUrl(event)} seed={event.department_id} sizes={sizes} label={label} className={className} />;
}
