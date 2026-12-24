"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Award, ListChecks, ScanLine, Trophy, Users, type LucideIcon } from "lucide-react";

import { FINISHED, STOPS, type JourneyTone, type Stop } from "@/lib/journey";
import { cn } from "@/lib/utils";

export const STOP_ICON: Record<Stop, LucideIcon> = {
  prep: ListChecks,
  applicants: Users,
  attendance: ScanLine,
  points: Trophy,
  wrap: Award,
};

/**
 * One finished or coming stage: a round bar like the logo's. Finished ones lean
 * and lap over each other in the colour of whose turn it is; the rest lie flat.
 */
function Bar({ done, i, tone, className }: { done: boolean; i: number; tone: JourneyTone; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("block rounded-full", done ? "-mx-1.5" : "mx-0.5", className)}
      style={
        done
          ? { background: `var(--st-${tone})`, rotate: i % 2 ? "6deg" : "-6deg", outline: "3px solid var(--under)" }
          : { background: "var(--track)" }
      }
    />
  );
}

export interface RibbonStop {
  key: Stop;
  /** Where the stop's page is; null while there is nothing behind it yet. */
  href: string | null;
  /** A word under its name, on wide screens. */
  note?: React.ReactNode;
}

/**
 * The event's five stages on one line: how far it has come, and the way around
 * its pages. The black pill is the stage the event is AT; an underlined name is
 * another stage's page being LOOKED at.
 */
export function EventRibbon({
  at,
  tone,
  looking,
  stops,
  className,
}: {
  at: number;
  tone: JourneyTone;
  looking?: Stop;
  stops: RibbonStop[];
  className?: string;
}) {
  const t = useTranslations("journey");
  return (
    <nav aria-label={t("label")} className={cn("px-3 pt-5 pb-4 sm:px-6 sm:pt-6 sm:pb-5", className)}>
      <ol className="grid" style={{ gridTemplateColumns: stops.map((_, i) => (i === at ? "minmax(max-content, 1.25fr)" : "minmax(0, 1fr)")).join(" ") }}>
        {stops.map((stop, i) => {
          const Icon = STOP_ICON[stop.key];
          const now = i === at;
          const selected = looking === stop.key;
          const body = (
            <>
              <span className="grid h-11 items-center sm:h-13">
                {now ? (
                  <span className="bg-primary text-primary-foreground relative z-10 flex h-10 items-center justify-center gap-2 rounded-full px-3.5 text-[13px] font-bold whitespace-nowrap sm:h-12 sm:px-5 sm:text-[17px]">
                    <Icon className="size-[18px] shrink-0 sm:size-5" strokeWidth={2.2} aria-hidden="true" />
                    {t(`stops.${stop.key}`)}
                  </span>
                ) : (
                  <Bar done={i < at} i={i} tone={tone} className="h-3.5 sm:h-[18px]" />
                )}
              </span>
              {now ? null : (
                <span
                  className={cn(
                    "inline-block max-w-full border-b-2 border-transparent text-[12px] leading-6 font-semibold whitespace-nowrap ltr:text-[11px] sm:text-[15px] sm:ltr:text-[15px]",
                    selected ? "border-foreground font-bold" : i > at && "text-ink-3",
                    stop.href && !selected && "group-hover:border-line-strong",
                  )}
                >
                  {t(`stops.${stop.key}`)}
                </span>
              )}
              {stop.note ? <span className={cn("text-ink-2 line-clamp-1 max-w-full px-1 text-[14px] leading-6 max-sm:hidden", now && "font-medium")}>{stop.note}</span> : null}
              {now ? <span className="sr-only">{t("here")}</span> : null}
            </>
          );
          const shape = "group block min-w-0 rounded-xl text-center outline-none";
          return (
            <li key={stop.key} className="min-w-0">
              {stop.href ? (
                <Link
                  href={stop.href}
                  prefetch
                  aria-current={selected ? "page" : undefined}
                  className={cn(shape, "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2")}
                >
                  {body}
                </Link>
              ) : (
                <span className={cn(shape, "cursor-default")} title={t("notYet")}>
                  {body}
                  <span className="sr-only">{t("notYet")}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** "Attendance, stop 3 of 5", for screen readers. */
function useProgressWords(at: number) {
  const t = useTranslations("journey");
  return at >= FINISHED ? t("finished") : t("progress", { stop: t(`stops.${STOPS[at]}`), n: at + 1 });
}

/** The same line inside a row, with no names: the column heads carry them, or the row's own words do. */
export function RowRibbon({ at, tone, className }: { at: number; tone: JourneyTone; className?: string }) {
  const words = useProgressWords(at);
  return (
    <div role="img" aria-label={words} className={cn("grid h-9 grid-cols-5 items-center", className)}>
      {STOPS.map((stop, i) => {
        const Icon = STOP_ICON[stop];
        return i === at ? (
          <span key={stop} className="bg-primary text-primary-foreground relative z-10 mx-auto grid h-8 w-full max-w-14 place-items-center rounded-full">
            <Icon className="size-4" strokeWidth={2.4} />
          </span>
        ) : (
          <Bar key={stop} done={i < at} i={i} tone={tone} className="h-2.5" />
        );
      })}
    </div>
  );
}
