"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, CalendarDays, Clock } from "lucide-react";

import { Poster } from "@/components/event-bits";
import { RowLine, STEP_ICON } from "@/components/event-line";
import { FloodCard, LoopArt, LoopArtWide } from "@/components/flood-card";
import { Button } from "@/components/ui/button";
import { daysText } from "@/lib/days";
import { intlLocale, isolate, useListFormat, useTimeAgo } from "@/lib/format";
import { stepNow, type Journey } from "@/lib/journey";
import { cn } from "@/lib/utils";

const DAY = 86_400_000;
const utc = (date: string) => new Date(`${date}T00:00:00Z`);

/** An event's lines in the reader's language: what it says about itself, its dates, its department, its button. */
export function useJourneyWords() {
  const t = useTranslations("journey");
  const teams = useTranslations("pipeline.teams");
  const locale = useLocale();
  const list = useListFormat();
  const timeAgo = useTimeAgo();

  return React.useMemo(() => {
    const loc = intlLocale(locale);
    const day = new Intl.DateTimeFormat(loc, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
    const clock = new Intl.DateTimeFormat(loc, { hour: "numeric", minute: "2-digit" });
    const wall = new Intl.DateTimeFormat(loc, { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
    const moment = new Intl.DateTimeFormat(loc, { weekday: "long" });

    /** "tomorrow 6:00 pm", "Tuesday 6:00 pm". */
    const when = (iso: string) => {
      const at = new Date(iso);
      const today = new Date();
      const days = Math.round((new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / DAY);
      const name = days === 0 ? t("today") : days === 1 ? t("tomorrow") : moment.format(at);
      return `${name} ${clock.format(at)}`;
    };
    const dates = (d: readonly string[], options?: { weekdays?: boolean }) => {
      if (!d.length) return t("noDates");
      return d.length === 1 ? day.format(utc(d[0])) : daysText(d, loc, options);
    };
    return {
      when,
      /** "Wed 9 Dec", "7–9 Feb", "7 and 9 Feb". `weekdays` names two days apart, where there is room. */
      dates,
      /** "Wed 9 Dec". */
      day: (date: string) => day.format(utc(date.slice(0, 10))),
      time: (hhmm: string) => wall.format(new Date(`1970-01-01T${hhmm}:00Z`)),
      title: (j: Journey) => j.title || t("noTitle"),
      department: (j: Journey) => (locale === "ar" ? j.departmentArName ?? j.departmentName : j.departmentName ?? j.departmentArName) ?? t("club"),
      say: (j: Journey) => {
        if (j.say.key === "held" && j.due) return t("say.heldUntil", { when: when(j.due) });
        const values: Record<string, string | number> = { ...j.say.values };
        if (typeof values.name === "string") values.name = isolate(values.name);
        if (j.say.teams) values.teams = list(j.say.teams.map((team) => teams(team)));
        return t(`say.${j.say.key}`, values);
      },
      action: (j: Journey) => (j.action ? t(`do.${j.action.key}`) : null),
      /** Under "with Design": when they expect to finish, or how long it has been there. */
      wait: (j: Journey) => {
        const expected = j.holders.length === 1 ? j.holders[0].expectedOn : null;
        if (expected) {
          const today = new Date().toISOString().slice(0, 10);
          return t(expected < today ? "late" : "expected", { day: day.format(utc(expected)) });
        }
        return j.since && !j.action && j.request ? t("since", { ago: timeAgo(j.since) }) : null;
      },
    };
  }, [t, teams, locale, list, timeAgo]);
}

const SAY_INK = { yellow: "text-foreground", red: "text-red-ink", blue: "text-ink-2", green: "text-green-ink" } as const;

/** A dot in the colour of whose turn it is, before the line that says it. */
export function SayDot({ tone }: { tone: Journey["tone"] }) {
  return <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: `var(--st-${tone})` }} />;
}

/** The names of the three groups of steps over a list of rows. Wide screens only. */
export function JourneyHead({ className, children }: { className?: string; children?: React.ReactNode }) {
  const t = useTranslations("journey.chapters");
  return (
    <div aria-hidden="true" className={cn(ROW_GRID, "text-ink-3 hidden px-5 pt-3.5 text-[13px] font-bold @min-[860px]:grid", className)}>
      <span>{children}</span>
      <span className="grid grid-cols-3 text-center">
        {(["request", "teams", "event"] as const).map((chapter) => (
          <span key={chapter}>{t(chapter)}</span>
        ))}
      </span>
    </div>
  );
}

const ROW_GRID = "@min-[860px]:grid-cols-[minmax(230px,1.1fr)_minmax(320px,1.5fr)_210px] @min-[860px]:gap-3";

/** One event in a list: what it is, how far it has come, and whose turn it is. The whole row opens it. */
export function JourneyRow({ journey: j, showDepartment = false, plain = false }: { journey: Journey; showDepartment?: boolean; /** Always a row, for a list that isn't about whose turn it is. */ plain?: boolean }) {
  const words = useJourneyWords();
  const wait = words.wait(j);
  const block = Boolean(j.action) && !plain;
  const body = (
    <>
      <div className="flex min-w-0 items-center gap-3.5">
        <Poster src={j.image} seed={j.departmentId} sizes="64px" className={cn("rounded-[10px]", block ? "w-14 @min-[860px]:w-16" : "w-12 @min-[860px]:w-[52px]")} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className={cn("cut-name line-clamp-2 leading-snug font-bold", block ? "text-[18px]" : "text-[16px]")}>
            <Link href={j.href} className="focus-visible:after:outline-ring outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2">
              <bdi>{words.title(j)}</bdi>
            </Link>
          </h3>
          <span className="text-ink-2 tabular truncate text-[14px]">
            {words.dates(j.dates)}
            {showDepartment ? <>، <bdi>{words.department(j)}</bdi></> : null}
          </span>
        </div>
      </div>
      <RowLine line={j.line} tone={j.tone} />
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 @min-[860px]:flex-col @min-[860px]:items-start @min-[860px]:justify-center">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 @min-[860px]:flex-none">
          <span className={cn("min-w-0 text-[15px] leading-snug", j.action ? "font-semibold" : cn("font-medium", SAY_INK[j.tone]))}>{words.say(j)}</span>
          {wait ? <span className="text-ink-3 text-[13px]">{wait}</span> : null}
        </span>
        {j.action ? (
          <Button asChild size="sm" variant={block ? "default" : "outline"} className="relative z-10">
            <Link href={j.action.href}>{words.action(j)}</Link>
          </Button>
        ) : null}
      </div>
    </>
  );
  // Your turn is a block of its own; the rest are rows of a list.
  const grid = cn("relative grid items-center gap-x-3 gap-y-2.5 px-4 py-3.5 @min-[860px]:px-5", ROW_GRID);
  return block ? (
    <FloodCard as="li" tone={j.tone} className={cn(grid, "rounded-2xl")}>
      {body}
    </FloodCard>
  ) : (
    <li className={cn(grid, "border-line has-[a:hover]:bg-surface-2 border-b transition-colors last:border-b-0")}>{body}</li>
  );
}

/** The first thing waiting on the reader, as large as the page can say it. */
export function JourneyHero({ journey: j }: { journey: Journey }) {
  const words = useJourneyWords();
  const t = useTranslations("home");
  const Icon = STEP_ICON[stepNow(j.line) ?? "wrap"];
  return (
    <FloodCard tone={j.tone} aria-labelledby="your-turn" className="flex h-full flex-col @min-[640px]:min-h-[290px]">
      <LoopArt className="absolute inset-y-0 end-0 -z-10 h-full w-[260px] @max-[640px]:hidden" />
      <LoopArtWide className="-mb-3 h-[100px] w-full @min-[640px]:hidden" />
      <div className="flex min-w-0 flex-1 flex-col p-5 @min-[640px]:max-w-[calc(100%-230px)] @min-[640px]:p-8">
        <h2 id="your-turn" className="text-ink-2 flex items-center gap-2 text-[15px] font-bold">
          <span className="bg-primary text-primary-foreground grid size-8 place-items-center rounded-full">
            <Icon className="size-4" strokeWidth={2.4} aria-hidden="true" />
          </span>
          {t("next")}
        </h2>
        <p className="cut-name mt-3 line-clamp-2 text-[27px] leading-[1.25] font-bold text-balance @min-[640px]:text-[36px]">
          <bdi>{words.title(j)}</bdi>
        </p>
        <p className="mt-1.5 text-[17px] font-bold">{words.say(j)}</p>
        <p className="text-ink-2 tabular mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[15px] font-medium">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-4" aria-hidden="true" />
            {words.dates(j.dates)}
          </span>
          {j.time ? (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden="true" />
              {words.time(j.time)}
            </span>
          ) : null}
        </p>
        <div className="mt-auto pt-6">
          <Button asChild size="xl" className="@max-[640px]:w-full">
            <Link href={j.action?.href ?? j.href}>
              {words.action(j)}
              <ArrowLeft className="ltr:-scale-x-100" />
            </Link>
          </Button>
        </div>
      </div>
    </FloodCard>
  );
}

/** The next few after the hero: one tap each, in the colour of their state. */
export function JourneyChip({ journey: j }: { journey: Journey }) {
  const words = useJourneyWords();
  return (
    <li className="group bg-card border-line has-[a:hover]:border-line-strong relative flex min-h-[86px] flex-1 items-center gap-3.5 rounded-xl border p-3.5 shadow-[var(--e1)] transition-[box-shadow,border-color] duration-200 has-[a:hover]:shadow-[var(--e2)]">
      <Poster src={j.image} seed={j.departmentId} sizes="56px" className="w-12 rounded-[12px]" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h3 className="cut-name line-clamp-1 text-[17px] leading-snug font-extrabold">
          <Link href={j.action?.href ?? j.href} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2">
            <bdi>{words.title(j)}</bdi>
          </Link>
        </h3>
        <span className="text-ink-2 flex items-center gap-2 text-[14px] leading-snug font-medium">
          <SayDot tone={j.tone} />
          <span className="line-clamp-2">{words.say(j)}</span>
        </span>
      </div>
      <FloodCard as="div" tone={j.tone} aria-hidden="true" className="dark:data-[tone=yellow]:bg-primary! dark:data-[tone=yellow]:text-primary-foreground! grid size-11 shrink-0 place-items-center rounded-full transition-transform duration-200 group-hover:-translate-x-1 ltr:group-hover:translate-x-1">
        <ArrowLeft className="size-5 ltr:-scale-x-100" strokeWidth={2.4} />
      </FloodCard>
    </li>
  );
}
