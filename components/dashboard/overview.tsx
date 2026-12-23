"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Award, CalendarClock, CheckCircle2, FilePen, Radio, Users, type LucideIcon } from "lucide-react";

import { EventThumb } from "@/components/event-bits";
import { NextStepLink } from "@/components/event-card";
import { RelativeDay } from "@/components/events-table";
import { LIST_ROW, ListCard, ListEmpty, RowChevron, SectionLink } from "@/components/list-card";
import { Count, IconTile, SectionHead } from "@/components/gdg";
import { TeamsLine } from "@/components/pipeline/roles";
import { TEAM_ICON, useDepartmentName, useFormatDateRange } from "@/components/pipeline/shared";
import { STAGE_STEP, StageBadge, StatusBadge, URGENCY_TONE } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { AttentionItem, AttentionKind } from "@/hooks/use-attention";
import { isEventLive, isEventUpcoming } from "@/lib/event-lifecycle";
import { cn, parseLocalDateTime } from "@/lib/utils";
import type { Event } from "@/lib/api-types";
import type { EventRequestSummary, InboxItem } from "@/lib/pipeline-types";
import { intlLocale, useTimeAgo } from "@/lib/format";

const STEPS = ["draft", "in_review", "media", "ready", "published"] as const;

function ListSkeleton() {
  return (
    <ListCard className="flex flex-col gap-3 p-4">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </ListCard>
  );
}

/**
 * Where every request stands, on a wide screen: one column per step. A card
 * carries a note only when it says more than its column: sent back, or how far
 * each team has got.
 */
export function StageBoard({
  requests,
  title,
}: {
  requests: EventRequestSummary[];
  title: string;
}) {
  const t = useTranslations("pipeline");
  const td = useTranslations("dashboard.stages");
  const departmentName = useDepartmentName();
  const formatRange = useFormatDateRange();
  const MAX = 3;

  return (
    <section aria-labelledby="stage-board">
      <SectionHead
        id="stage-board"
        title={title}
        count={requests.length || undefined}
        action={<SectionLink href="/pipeline">{td("open")}</SectionLink>}
      />
        <div className="grid grid-cols-5 gap-3">
          {STEPS.map((step, i) => {
            const items = requests.filter((r) => STAGE_STEP[r.stage] === i);
            return (
              <div key={step} className="bg-surface-2 dark:bg-card flex min-w-0 flex-col gap-2 rounded-2xl p-2.5">
                <header className="flex items-center justify-between gap-2 px-1.5 py-1">
                  <h3 className="text-[14px] font-bold">{t(`stepNames.${step}`)}</h3>
                  <Count>{items.length}</Count>
                </header>
                {items.slice(0, MAX).map((r) => (
                  <Link
                    key={r.id}
                    href={`/pipeline/requests/${r.id}`}
                    className="bg-card dark:bg-surface-2 hover:bg-background dark:hover:bg-surface-3 focus-visible:outline-ring flex flex-col items-start gap-0.5 rounded-lg px-3 py-2.5 transition-colors outline-none focus-visible:outline-2"
                  >
                    <b className="line-clamp-2 w-full text-[14px] leading-snug font-bold"><bdi>{r.title || t("requests.untitled")}</bdi></b>
                    <span className="text-ink-2 w-full truncate text-[13px]"><bdi>{departmentName(r.department)}</bdi></span>
                    <span className="text-ink-2 tabular text-[13px]">{r.start_date ? formatRange(r.start_date, r.end_date) : t("requests.noDates")}</span>
                    {r.stage === "returned" ? <StageBadge stage="returned" className="mt-1.5" /> : null}
                    {r.stage === "in_review" ? <TeamsLine request={r} className="mt-1 text-[13px]" /> : null}
                  </Link>
                ))}
                {items.length > MAX ? (
                  <Link href="/pipeline" className="text-ink-2 hover:text-foreground px-1.5 py-1 text-[13px] font-bold">
                    {td("moreInStep", { count: items.length - MAX })}
                  </Link>
                ) : null}
              </div>
            );
          })}
        </div>
    </section>
  );
}

/** What is waiting on the caller's teams, oldest first. */
export function TeamInbox({ items, title }: { items: InboxItem[]; title: string }) {
  const t = useTranslations("pipeline");
  const td = useTranslations("dashboard");
  const departmentName = useDepartmentName();
  const formatRange = useFormatDateRange();
  const timeAgo = useTimeAgo();

  return (
    <section aria-labelledby="team-inbox">
      <SectionHead
        id="team-inbox"
        title={title}
        count={items.length}
        countTone="yellow"
        action={<SectionLink href={`/pipeline?view=${items[0].team}`}>{td("openInbox")}</SectionLink>}
      />
      <ListCard>
        <ul>
          {items.map(({ request, team, opened_at }) => (
            <li key={`${request.id}-${team}`} className="last:*:border-b-0">
              <Link href={`/pipeline/requests/${request.id}`} className={LIST_ROW}>
                <IconTile tone="yellow" icon={TEAM_ICON[team]} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <b className="line-clamp-2 text-[15px] leading-snug font-bold"><bdi>{request.title || t("requests.untitled")}</bdi></b>
                  <span className="text-ink-2 truncate text-[13px]">
                    <bdi>{departmentName(request.department)}</bdi> ·{" "}
                    <span className="tabular">{request.start_date ? formatRange(request.start_date, request.end_date) : t("requests.noDates")}</span>
                  </span>
                </span>
                <span className="text-ink-2 shrink-0 text-[13px] @max-md:hidden">{t("views.arrived", { ago: timeAgo(opened_at) })}</span>
                <RowChevron />
              </Link>
            </li>
          ))}
        </ul>
      </ListCard>
    </section>
  );
}

/** Published events that are live or upcoming, each with the one step it is waiting for. */
export function EventsNow({ events, isPending }: { events: Event[] | undefined; isPending: boolean }) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const when = React.useMemo(
    () => new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }),
    [locale],
  );
  const [nowMs] = React.useState(() => Date.now());
  const list = (events ?? [])
    .filter((e) => isEventLive(e, nowMs) || isEventUpcoming(e, nowMs))
    .sort((a, b) => {
      const aLive = isEventLive(a, nowMs);
      const bLive = isEventLive(b, nowMs);
      if (aLive !== bLive) return aLive ? -1 : 1;
      return a.start_datetime.localeCompare(b.start_datetime);
    })
    .slice(0, 5);

  return (
    <section aria-labelledby="events-now">
      <SectionHead id="events-now" title={t("events")} action={<SectionLink href="/events">{t("allEvents")}</SectionLink>} />
      {isPending ? (
        <ListSkeleton />
      ) : !list.length ? (
        <ListCard><ListEmpty>{t("noEvents")}</ListEmpty></ListCard>
      ) : (
        <ListCard>
          <ul>
            {list.map((e) => {
              const start = parseLocalDateTime(e.start_datetime);
              return (
                <li key={e.id} className="border-line has-[a:hover]:bg-surface-2 relative flex items-center gap-3 border-b px-4 py-2.5 transition-colors last:border-b-0">
                  <EventThumb event={e} className="max-@lg:self-start" />
                  <div className="flex min-w-0 flex-1 flex-col @lg:flex-row @lg:items-center @lg:gap-4">
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <Link
                        href={`/events/${e.id}`}
                        className="focus-visible:after:outline-ring line-clamp-2 text-[15px] leading-snug font-bold outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 @lg:line-clamp-1"
                      >
                        <bdi>{e.name}</bdi>
                      </Link>
                      <span className="text-ink-2 tabular truncate text-[13px]">{when.format(start)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 @lg:shrink-0">
                      {isEventLive(e, nowMs) ? (
                        <StatusBadge event={e} now={nowMs} />
                      ) : (
                        <span className="text-ink-2 text-[13px]"><RelativeDay date={start} now={nowMs} /></span>
                      )}
                      <NextStepLink event={e} now={nowMs} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </ListCard>
      )}
    </section>
  );
}

const ATTENTION_ICON: Record<AttentionKind, LucideIcon> = {
  liveNow: Radio,
  draftSoon: CalendarClock,
  draft: FilePen,
  registrationSoon: Users,
  certificates: Award,
};

/** Everything waiting on an admin, ranked by how much it hurts to leave it. Each row goes to where it is done. */
export function AttentionList({
  items,
  oldDraftsCount = 0,
  isPending,
  club = false,
}: {
  items: AttentionItem[];
  oldDraftsCount?: number;
  isPending: boolean;
  /** A super admin sees every department's events: say so, and name each event's department. */
  club?: boolean;
}) {
  const t = useTranslations("dashboard");
  const tq = useTranslations("dashboard.queue");
  const locale = useLocale();

  return (
    <section aria-labelledby="attention">
      <SectionHead id="attention" title={club ? t("attentionClub") : t("attention")} count={items.length || undefined} />
      {isPending ? (
        <ListSkeleton />
      ) : (
        <ListCard>
          <ul>
            {!items.length ? (
              <li className="border-line flex min-h-16 items-center gap-3 border-b px-4 py-3 last:border-b-0">
                <IconTile tone="green" icon={CheckCircle2} />
                <b className="text-[15px] font-bold">{t("allClearTitle")}</b>
              </li>
            ) : null}
            {items.map((item) => {
              const department = club
                ? locale === "ar"
                  ? item.event.department_ar_name ?? item.event.department_name
                  : item.event.department_name
                : null;
              return (
                <li key={item.id} className="last:*:border-b-0">
                  <Link href={item.href} className={LIST_ROW}>
                    <IconTile tone={URGENCY_TONE[item.urgency]} icon={ATTENTION_ICON[item.kind]} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <b className="line-clamp-2 text-[15px] leading-snug font-bold">
                        {tq(`${item.kind}.title`, { count: item.count ?? 0, days: item.days })}
                      </b>
                      <span className="text-ink-2 truncate text-[13px]"><bdi>{item.event.name}</bdi></span>
                      <span className="text-ink-2 text-[13px]">
                        {department ? <><bdi>{department}</bdi> · </> : null}
                        {tq(`${item.kind}.detail`, { days: item.days })}
                      </span>
                    </span>
                    <span className="sr-only">{tq(`${item.kind}.action`)}</span>
                    <RowChevron />
                  </Link>
                </li>
              );
            })}
            {oldDraftsCount > 0 ? (
              <li className="last:*:border-b-0">
                <Link href="/events?view=drafts" className={cn(LIST_ROW, "text-ink-2 min-h-12 text-[14px]")}>
                  <span className="min-w-0 flex-1">{tq("oldDrafts", { count: oldDraftsCount })}</span>
                  <RowChevron />
                </Link>
              </li>
            ) : null}
          </ul>
        </ListCard>
      )}
    </section>
  );
}

export type Stat = { label: string; value: React.ReactNode; note?: string };

/** The real numbers, two by two, or in one row where there is room. */
export function Stats({ stats }: { stats: Stat[] }) {
  return (
    <div className="@container">
    <dl className="bg-line border-line grid grid-cols-2 gap-px overflow-hidden rounded-xl border @lg:flex">
      {stats.map((s) => (
        <div key={s.label} className="bg-card flex flex-1 flex-col-reverse justify-end gap-0.5 px-4 py-3.5 last:odd:col-span-2">
          {s.note ? <dd className="text-ink-3 text-[13px]">{s.note}</dd> : null}
          <dt className="text-ink-2 text-[13px]">{s.label}</dt>
          <dd className="tabular text-[24px] leading-tight font-bold">{s.value}</dd>
        </div>
      ))}
    </dl>
    </div>
  );
}
