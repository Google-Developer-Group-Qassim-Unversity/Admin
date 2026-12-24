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
function Bar({ i, at, tone, className }: { i: number; at: number; tone: JourneyTone; className?: string }) {
  const done = i < at;
  return (
    <span
      aria-hidden="true"
      // Finished bars lap over each other, never over the pill or the edge.
      className={cn("block rounded-full", done && i > 0 ? "-ms-1.5" : "ms-0.5", i < at - 1 ? "-me-1.5" : "me-0.5", className)}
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
                  <span className="bg-primary text-primary-foreground mx-0.5 flex h-10 items-center justify-center gap-2 rounded-full px-3.5 text-[13px] font-bold whitespace-nowrap sm:h-12 sm:px-5 sm:text-[17px]">
                    <Icon className="size-[18px] shrink-0 sm:size-5" strokeWidth={2.2} aria-hidden="true" />
                    {t(`stops.${stop.key}`)}
                  </span>
                ) : (
                  <Bar i={i} at={at} tone={tone} className="h-3.5 sm:h-[18px]" />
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

/** The same line inside a row. Where the row is wide the column heads carry the names; on a phone the pill says its own. */
export function RowRibbon({ at, tone, className }: { at: number; tone: JourneyTone; className?: string }) {
  const t = useTranslations("journey.stops");
  const words = useProgressWords(at);
  const columns = STOPS.map((_, i) => (i === at ? "max-content" : "minmax(0, 1fr)")).join(" ");
  return (
    <div
      role="img"
      aria-label={words}
      style={{ "--columns": columns } as React.CSSProperties}
      className={cn("grid h-9 grid-cols-(--columns) items-center @min-[860px]:grid-cols-5", className)}
    >
      {STOPS.map((stop, i) => {
        const Icon = STOP_ICON[stop];
        return i === at ? (
          <span key={stop} className="bg-primary text-primary-foreground mx-0.5 flex h-8 items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-bold">
            <Icon className="size-4 shrink-0" strokeWidth={2.4} />
            <span className="@min-[860px]:hidden">{t(stop)}</span>
          </span>
        ) : (
          <Bar key={stop} i={i} at={at} tone={tone} className="h-2.5" />
        );
      })}
    </div>
  );
}
