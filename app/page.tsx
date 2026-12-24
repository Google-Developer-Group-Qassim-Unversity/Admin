"use client";

import * as React from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { CalendarClock, CalendarPlus, MailWarning, Trophy, type LucideIcon } from "lucide-react";

import { EventPoster, useEventDates } from "@/components/event-bits";
import { FloodCard, Faces, type FloodTone } from "@/components/flood-card";
import { SectionHead } from "@/components/gdg";
import { JourneyChip, JourneyHead, JourneyHero, JourneyRow } from "@/components/journey";
import { ListCard, ListEmpty, RowChevron, SectionLink } from "@/components/list-card";
import { PageTitle } from "@/components/page-title";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/hooks/use-access";
import { useBookingExceptions } from "@/hooks/use-booking-exceptions";
import { useFailedEmails } from "@/hooks/use-failed-emails";
import { useJourneys } from "@/hooks/use-journeys";
import { memberStatsQuery } from "@/hooks/use-members";
import { usePointRequests } from "@/hooks/use-point-requests";
import { useApi } from "@/lib/api/client";
import type { Event } from "@/lib/api-types";
import { isEventLive, isEventUpcoming } from "@/lib/event-lifecycle";
import { useFormatters } from "@/lib/format";
import { cn } from "@/lib/utils";
import { recipientsMissed } from "@/lib/failed-sends";
import { FINISHED, byDate, byUrgency, byWait, isAbandoned, type Journey } from "@/lib/journey";

/**
 * Home, by what the person opening it needs: what waits on them, then their
 * department's events and who has each one. Someone who looks after the whole
 * club then gets what is stuck with others and what only they can answer.
 */
export default function HomePage() {
  const t = useTranslations("home");
  const { user } = useUser();
  const { isSuperAdmin, can } = useAccess();
  const canBook = can("pipeline.request");
  const { journeys: all, own, pipeline, now, isPending } = useJourneys();
  const journeys = React.useMemo(() => all.filter((j) => !j.request || !isAbandoned(j.request, now)), [all, now]);

  const waiting = React.useMemo(() => journeys.filter((j) => j.action).sort(byUrgency), [journeys]);
  const mine = React.useMemo(
    () => journeys.filter((j) => j.departmentId != null && own.has(j.departmentId) && j.at < FINISHED).sort(byDate),
    [journeys, own],
  );
  const stuck = React.useMemo(
    () => journeys.filter((j) => !j.action && j.at === 0 && !(j.departmentId != null && own.has(j.departmentId))).sort(byWait),
    [journeys, own],
  );
  const soon = React.useMemo(
    () =>
      journeys
        .filter((j): j is Journey & { event: Event } => !!j.event && (isEventLive(j.event, now) || isEventUpcoming(j.event, now)))
        .sort((a, b) => Number(isEventLive(b.event, now)) - Number(isEventLive(a.event, now)) || byDate(a, b))
        .slice(0, 8),
    [journeys, now],
  );
  const [hero, ...rest] = waiting;
  const next = rest.slice(0, 3);

  return (
    <div className="@container mx-auto flex w-full max-w-[1280px] flex-col gap-9 lg:mx-0">
      <div className="flex flex-col gap-4">
        <PageTitle title={user?.firstName ? t("hi", { name: user.firstName }) : t("hello")} />
        {isPending ? (
          <Skeleton className="h-[290px] w-full rounded-4xl" />
        ) : hero ? (
          <div className="flex flex-col gap-3">
            <div className={cn("grid gap-3.5", next.length > 1 && "@min-[900px]:grid-cols-[minmax(0,1.75fr)_minmax(300px,1fr)]")}>
              <div className="@container min-w-0">
                <JourneyHero journey={hero} />
              </div>
              {next.length ? (
                <ul className="flex min-w-0 flex-col gap-3">
                  {next.map((j) => (
                    <JourneyChip key={j.id} journey={j} />
                  ))}
                </ul>
              ) : null}
            </div>
            {rest.length > next.length ? (
              <Link href="/events" className="text-ink-2 hover:text-foreground inline-flex min-h-9 w-fit items-center px-1 text-[15px] font-bold underline-offset-4 hover:underline">
                {t("more", { count: rest.length - next.length })}
              </Link>
            ) : null}
          </div>
        ) : (
          <AllClear canBook={canBook} />
        )}
      </div>

      <Desk />

      {own.size ? (
        <section aria-labelledby="my-events">
          <SectionHead id="my-events" title={t("mine")} action={<SectionLink href="/events">{t("all")}</SectionLink>} />
          <JourneyList journeys={mine.slice(0, 6)} empty={t(canBook ? "mineEmpty" : "mineEmptyRest")} isPending={isPending} showDepartment={own.size > 1} />
        </section>
      ) : null}

      {isSuperAdmin ? (
        <section aria-labelledby="stuck">
          <SectionHead id="stuck" title={t("stuck")} count={stuck.length || undefined} action={<SectionLink href="/events?of=club">{t("all")}</SectionLink>} />
          <JourneyList journeys={stuck.slice(0, 5)} empty={t("stuckEmpty")} isPending={isPending} showDepartment />
        </section>
      ) : null}

      {soon.length ? <SoonStrip events={soon.map((j) => j.event)} now={now} /> : null}
      {isSuperAdmin ? <Totals events={soon.map((j) => j.event)} now={now} /> : null}
    </div>
  );
}

function JourneyList({ journeys, empty, isPending, showDepartment }: { journeys: Journey[]; empty: string; isPending: boolean; showDepartment?: boolean }) {
  if (isPending) return <Skeleton className="h-56 w-full rounded-xl" />;
  return (
    <ListCard>
      {journeys.length ? (
        <>
          <JourneyHead />
          <ul>
            {journeys.map((j) => (
              <JourneyRow key={j.id} journey={j} showDepartment={showDepartment} />
            ))}
          </ul>
        </>
      ) : (
        <ListEmpty>
          <span className="flex flex-wrap items-center gap-4">
            <Faces mood="sleep" className="w-28 shrink-0" />
            {empty}
          </span>
        </ListEmpty>
      )}
    </ListCard>
  );
}

/** Nothing waits on the reader: say so once, and offer the one thing they might want. */
function AllClear({ canBook }: { canBook: boolean }) {
  const t = useTranslations("home");
  return (
    <section className="event-sky border-line flex items-center gap-8 rounded-4xl border px-6 py-7 shadow-[var(--e1)] max-sm:flex-col-reverse max-sm:items-start max-sm:gap-4 sm:px-9">
      <div className="flex min-w-0 flex-1 flex-col items-start">
        <h2 className="text-[27px] leading-tight font-black text-balance sm:text-[32px]">{t("clear.title")}</h2>
        <p className="text-ink-2 mt-2 text-[16px] text-pretty">{t(canBook ? "clear.body" : "clear.bodyRest")}</p>
        {canBook ? (
          <Button asChild size="xl" className="mt-5">
            <Link href="/pipeline?book=1">
              <CalendarPlus />
              {t("book")}
            </Link>
          </Button>
        ) : null}
      </div>
      <Faces mood="happy" className="w-32 shrink-0 sm:w-48" />
    </section>
  );
}

/** Requests that only the reader can answer: points, late bookings, mail that didn't arrive. Nothing when there are none. */
function Desk() {
  const t = useTranslations("home");
  const { can } = useAccess();
  const points = usePointRequests({ status: "pending" }, can("points.request_review"));
  const exceptions = useBookingExceptions({ pending: true }, can("pipeline.answer_exceptions"));
  const failed = useFailedEmails(can("emails.logs")).reduce((sum, send) => sum + recipientsMissed(send), 0);

  const items: { key: string; count: number; href: string; icon: LucideIcon; tone: FloodTone; title: string; hint: string }[] = [
    { key: "exceptions", count: exceptions.data?.length ?? 0, href: "/pipeline", icon: CalendarClock, tone: "blue" as const, title: "exceptions", hint: "exceptionsHint" },
    { key: "points", count: points.data?.length ?? 0, href: "/points/requests", icon: Trophy, tone: "green" as const, title: "pointRequests", hint: "pointRequestsHint" },
    { key: "failed", count: failed, href: "/manage-emails", icon: MailWarning, tone: "red" as const, title: "failedEmails", hint: "failedEmailsHint" },
  ].filter((item) => item.count > 0);
  if (!items.length) return null;

  return (
    <section aria-labelledby="desk">
      <SectionHead id="desk" title={t("desk")} />
      <ul className="grid gap-3 @min-[620px]:auto-cols-fr @min-[620px]:grid-flow-col">
        {items.map(({ icon: Icon, ...item }) => (
          <li key={item.key} className="bg-card border-line [background-image:var(--card-light)] has-[a:hover]:border-line-strong relative flex items-center gap-3.5 rounded-xl border p-4 shadow-[var(--e1)] transition-colors">
            <FloodCard as="div" tone={item.tone} aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-[16px]">
              <Icon className="size-[22px]" />
            </FloodCard>
            <span className="flex min-w-0 flex-1 flex-col">
              <Link href={item.href} className="focus-visible:after:outline-ring text-[17px] leading-snug font-extrabold outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2">
                {t(item.title, { count: item.count })}
              </Link>
              <span className="text-ink-2 text-[14px]">{t(item.hint)}</span>
            </span>
            <RowChevron />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What members can see now and next, by poster. */
function SoonStrip({ events, now }: { events: Event[]; now: number }) {
  const t = useTranslations("home");
  const dates = useEventDates();
  return (
    <section aria-labelledby="soon">
      <SectionHead id="soon" title={t("soon")} />
      <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pt-1 pb-4 sm:-mx-6 sm:scroll-px-6 sm:px-6">
        {events.map((e) => (
          <li key={e.id} className="group relative w-[148px] shrink-0 snap-start sm:w-[168px]">
            <EventPoster event={e} sizes="168px" className="w-full rounded-[18px] shadow-[var(--e2)] transition-transform duration-200 group-hover:-translate-y-1 motion-reduce:transform-none" />
            <h3 className="mt-2.5 line-clamp-2 text-[15px] leading-snug font-extrabold">
              <Link href={`/events/${e.id}`} className="focus-visible:after:outline-ring outline-none after:absolute after:inset-0 after:rounded-[18px] focus-visible:after:outline-2 focus-visible:after:outline-offset-2">
                <bdi>{e.name}</bdi>
              </Link>
            </h3>
            {isEventLive(e, now) ? (
              <StatusBadge event={e} now={now} className="mt-1" />
            ) : (
              <span className="text-ink-2 tabular text-[14px]">
                {dates.weekday(e.start_datetime)} {dates.day(e.start_datetime)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The club in numbers, last: nobody opens Home for them. */
function Totals({ events, now }: { events: Event[]; now: number }) {
  const t = useTranslations("home");
  const api = useApi();
  const fmt = useFormatters();
  const { can } = useAccess();
  const members = useQuery({ ...memberStatsQuery(api), enabled: can("members.view") });
  const emails = useQuery({ queryKey: ["emails", "stats", "dashboard", 1], queryFn: () => api.emails.dashboardStats(1) });
  const pending = members.data ? members.data.total - members.data.authenticated : 0;
  const stats = [
    ...(members.data ? [{ key: "members", color: "blue", value: members.data.total, note: pending > 0 ? t("stats.pending", { count: fmt.number(pending) }) : null }] : []),
    { key: "open", color: "green", value: events.filter((e) => e.is_registration_open).length, note: null },
    { key: "live", color: "red", value: events.filter((e) => isEventLive(e, now)).length, note: null },
    { key: "emails", color: "yellow", value: emails.data?.total_24h ?? 0, note: null },
  ];
  return (
    <section aria-labelledby="totals">
      <SectionHead id="totals" title={t("totals")} />
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 @min-[760px]:grid-cols-4">
        {stats.map((s) => (
          <div key={s.key} className="flex flex-col-reverse justify-end border-s-4 ps-4" style={{ borderColor: `var(--st-${s.color})` }}>
            {s.note ? <dd className="text-ink-3 text-[13px]">{s.note}</dd> : null}
            <dt className="text-ink-2 text-[14px]">{t(`stats.${s.key}`)}</dt>
            <dd className="tabular text-[34px] leading-tight font-bold">{fmt.number(s.value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
