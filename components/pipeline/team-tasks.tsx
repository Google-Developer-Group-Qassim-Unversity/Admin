"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, CalendarX2, Check, ChevronDown, Hand, Hourglass, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { Poster } from "@/components/event-bits";
import { FloodCard } from "@/components/flood-card";
import { ShapeRow } from "@/components/shapes";
import { SectionHead } from "@/components/gdg";
import { useJourneyWords } from "@/components/journey";
import { ListCard, RowChevron } from "@/components/list-card";
import { PageHeader } from "@/components/page-header";
import { ExceptionsList } from "@/components/pipeline/exceptions";
import { BehalfNote, usePipelineRole } from "@/components/pipeline/roles";
import { useDepartmentName, useFormatTimeRange } from "@/components/pipeline/shared";
import { TaskHolder } from "@/components/pipeline/task-holder";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/hooks/use-access";
import { usePipelineRequest, useRequestSlice, useTakeTask } from "@/hooks/use-pipeline";
import { isolate, useFormatters, useListFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DesignBrief, EventRequestDetail, EventRequestSummary, LogisticsBrief, PipelineMe, PipelineTeam } from "@/lib/pipeline-types";

const stateOf = (r: EventRequestSummary, team: PipelineTeam) => r.task_states?.find((s) => s.team === team);
const dueOf = (r: EventRequestSummary, team: PipelineTeam) => stateOf(r, team)?.expected_on ?? r.start_date ?? "9";
const DONE_PAGE = 8;

/**
 * One team's work, nearest first: the next event at full size with what the
 * team needs to know and its button, then the rest as rows, then what went
 * back to its department, and what is done.
 */
export function TeamTasks({ team, me }: { team: PipelineTeam; me: PipelineMe }) {
  const t = useTranslations("tasks");
  const tt = useTranslations("pipeline.teams");
  const { can } = useAccess();
  const role = usePipelineRole(me);
  const mine = role.ownsTeam(team);
  const [who, setWho] = React.useState("all");
  const { data, isPending } = useRequestSlice({ team, teamStatuses: ["open", "returned"], pageSize: 100 });
  const items = (data?.items ?? []).filter((r) => who === "all" || stateOf(r, team)?.taken_by?.member_id === me.member_id);
  const open = items.filter((r) => stateOf(r, team)?.status === "open").sort((a, b) => dueOf(a, team).localeCompare(dueOf(b, team)));
  const returned = items.filter((r) => stateOf(r, team)?.status === "returned");
  const [first, ...rest] = open;

  return (
    <>
      <PageHeader title={t(`title.${team}`)}>
        {team === "logistics" && can("pipeline.bans") ? (
          <Button asChild variant="outline">
            <Link href="/pipeline/days">
              <CalendarX2 />
              {t("closeDays")}
            </Link>
          </Button>
        ) : null}
      </PageHeader>
      {!mine ? <BehalfNote>{t("overseen", { team: isolate(tt(team)) })}</BehalfNote> : null}
      {data?.items.length || who !== "all" ? (
        <SegmentedControl
          label={t("who.label")}
          value={who}
          onValueChange={setWho}
          options={[
            { value: "all", label: t("who.all") },
            { value: "me", label: t("who.me") },
          ]}
          className="sm:w-[240px]"
        />
      ) : null}

      {isPending ? (
        <Skeleton className="h-[330px] w-full rounded-4xl" />
      ) : first ? (
        <NextTask key={first.id} summary={first} team={team} mine={mine} />
      ) : (
        <section className="bg-card border-line flex items-center gap-8 rounded-4xl border px-6 py-8 max-sm:flex-col-reverse max-sm:items-start max-sm:gap-4 sm:px-9">
          <div className="flex-1">
            <h2 className="text-[27px] leading-tight font-black">{t(who === "all" ? "clear.title" : "clear.mine")}</h2>
            <p className="text-ink-2 mt-2 text-[16px]">{t("clear.body")}</p>
          </div>
          <ShapeRow className="w-36 shrink-0 sm:w-44" />
        </section>
      )}

      {team === "logistics" ? <ExceptionsList answering /> : null}

      {rest.length || returned.length ? (
        <section aria-labelledby="tasks-rest">
          <SectionHead id="tasks-rest" title={t("rest")} count={rest.length || undefined} />
          <ListCard>
            <ul>
              {rest.map((r) => (
                <TaskRow key={r.id} request={r} team={team} mine={mine} />
              ))}
              {returned.map((r) => (
                <TaskRow key={r.id} request={r} team={team} mine={false} returned />
              ))}
            </ul>
          </ListCard>
        </section>
      ) : null}

      <Done team={team} />
    </>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return children ? (
    <div className="flex gap-3 text-[15px] leading-relaxed">
      <dt className="text-ink-2 w-20 shrink-0">{label}</dt>
      <dd className="min-w-0 flex-1 font-bold break-words">{children}</dd>
    </div>
  ) : null;
}

/** What the team needs before it starts, in three or four lines; the rest is on the event's page. */
function Brief({ request, team }: { request: EventRequestDetail; team: PipelineTeam }) {
  const t = useTranslations("tasks.brief");
  const ts = useTranslations("pipeline.briefs.logistics");
  const list = useListFormat();
  const times = useFormatTimeRange();
  const d = request.details;
  const clamp = (text: string | null | undefined) => (text?.trim() ? <bdi className="line-clamp-3 whitespace-pre-line">{text.trim()}</bdi> : null);
  const design = (request.tasks.find((x) => x.team === "design")?.brief ?? {}) as DesignBrief;
  const logistics = (request.tasks.find((x) => x.team === "logistics")?.brief ?? {}) as LogisticsBrief;
  const time = d.daily_start_time ? <span className="tabular">{times(d.daily_start_time, d.daily_end_time)}</span> : null;

  return (
    <dl className="flex flex-col gap-1.5">
      {team === "design" ? (
        <>
          <Line label={t("text")}>{clamp(design.content)}</Line>
          <Line label={t("idea")}>{clamp(design.idea)}</Line>
        </>
      ) : team === "logistics" ? (
        <>
          <Line label={t("time")}>{time}</Line>
          <Line label={t("place")}>{logistics.venue ? <bdi>{logistics.room ? `${logistics.venue}، ${logistics.room}` : logistics.venue}</bdi> : null}</Line>
          <Line label={t("needs")}>
            {[...(logistics.services ?? []).map((s) => ts(`serviceOptions.${s}`)), ...(logistics.venue_needs ?? []).map((s) => ts(`venueNeedOptions.${s}`))].length
              ? list([...(logistics.services ?? []).map((s) => ts(`serviceOptions.${s}`)), ...(logistics.venue_needs ?? []).map((s) => ts(`venueNeedOptions.${s}`))])
              : null}
          </Line>
          <Line label={t("notes")}>{clamp(logistics.notes)}</Line>
        </>
      ) : (
        <>
          <Line label={t("time")}>{time}</Line>
          <Line label={t("about")}>{clamp(d.description)}</Line>
        </>
      )}
    </dl>
  );
}

function NextTask({ summary, team, mine }: { summary: EventRequestSummary; team: PipelineTeam; mine: boolean }) {
  const t = useTranslations("tasks");
  const tj = useTranslations("journey");
  const words = useJourneyWords();
  const departmentName = useDepartmentName();
  const { data: request } = usePipelineRequest(summary.id);
  const state = stateOf(summary, team);
  const today = new Date().toLocaleDateString("en-CA");
  const late = !!state?.expected_on && state.expected_on < today;
  const poster = summary.poster_url ?? (request?.tasks.find((x) => x.team === "design")?.deliverable?.poster_url as string | undefined) ?? null;

  return (
    <section aria-labelledby="next-task" className="bg-card border-line overflow-hidden rounded-4xl border">
      <FloodCard as="div" tone={late ? "red" : "yellow"} className="flex items-center gap-2.5 rounded-none px-5 py-3 text-[16px] font-extrabold sm:px-7">
        <Hourglass className="size-[18px]" aria-hidden="true" />
        {state?.expected_on ? t(late ? "lateBy" : "due", { day: words.day(state.expected_on) }) : summary.start_date ? t("eventOn", { day: words.day(summary.start_date) }) : t("next")}
      </FloodCard>
      {/* On a phone the poster stands beside the name and the rest runs under both. */}
      <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-x-4 gap-y-4 p-5 sm:flex sm:gap-6 sm:p-7">
        <Poster src={poster} seed={summary.department.id} sizes="190px" label={poster ? undefined : tj("noPoster")} className="w-[72px] self-start rounded-xl sm:w-[190px] sm:rounded-[20px]" />
        <div className="flex min-w-0 flex-1 flex-col gap-4 max-sm:contents">
          <div className="max-sm:self-center">
            <h2 id="next-task" className="text-[21px] leading-tight font-black text-balance sm:text-[30px]">
              <bdi>{summary.title || tj("noTitle")}</bdi>
            </h2>
            <p className="text-ink-2 mt-1 text-[16px]">
              <bdi>{departmentName(summary.department)}</bdi>
              {summary.start_date ? `، ${words.day(summary.start_date)}` : null}
            </p>
          </div>
          <div className="max-sm:col-span-2">
            {request ? <Brief request={request} team={team} /> : <Skeleton className="h-24 w-full rounded-xl" />}
          </div>
          <div className="mt-auto max-sm:col-span-2 flex flex-wrap items-center gap-3">
            <Button asChild size="xl" className="max-sm:w-full">
              <Link href={`/pipeline/requests/${summary.id}`}>
                {t(mine ? `do.${team}` : "open")}
                <ArrowLeft className="ltr:-scale-x-100" />
              </Link>
            </Button>
          </div>
          {request ? (
            <div className="max-sm:col-span-2">
              <TaskHolder request={request} team={team} mine={mine} />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** The day something is due, as a small tile. */
function DateTile({ date, icon: Icon, tone }: { date: string | null; icon?: typeof Undo2; tone?: "yellow" }) {
  const fmt = useFormatters();
  const at = date ? new Date(`${date}T12:00:00`) : null;
  return (
    <span className={cn("tabular grid size-[54px] shrink-0 place-content-center rounded-[16px] text-center leading-none", tone ? "bg-yellow text-pill-ink" : "bg-surface-3")}>
      {Icon || !at ? (
        Icon ? <Icon className="size-5" aria-hidden="true" /> : null
      ) : (
        <>
          <b className="text-[21px]">{fmt.custom(at, { day: "numeric" })}</b>
          <span className="mt-1 text-[12px] font-bold">{fmt.custom(at, { month: "short" })}</span>
        </>
      )}
    </span>
  );
}

function TaskRow({ request: r, team, mine, returned = false }: { request: EventRequestSummary; team: PipelineTeam; mine: boolean; returned?: boolean }) {
  const t = useTranslations("tasks");
  const th = useTranslations("pipeline.holder");
  const tj = useTranslations("journey");
  const words = useJourneyWords();
  const departmentName = useDepartmentName();
  const take = useTakeTask(r.id);
  const state = stateOf(r, team);
  const by = state?.taken_by;
  const onTake = async () => {
    try {
      await take.mutateAsync({ team, expectedOn: null });
      toast.success(t("taken"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : th("failed"));
    }
  };
  return (
    <li className="group border-line has-[a:hover]:bg-surface-2 relative flex items-center gap-3.5 border-b px-4 py-3 transition-colors last:border-b-0 sm:px-5">
      <DateTile date={state?.expected_on ?? r.start_date} icon={returned ? Undo2 : undefined} tone={by && !returned ? "yellow" : undefined} />
      <div className="min-w-0 flex-1">
        <h3 className="cut-name line-clamp-2 text-[17px] leading-snug font-extrabold">
          <Link href={`/pipeline/requests/${r.id}`} className="focus-visible:after:outline-ring outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2">
            <bdi>{r.title || tj("noTitle")}</bdi>
          </Link>
        </h3>
        <p className="text-ink-2 text-[14px]">
          <bdi>{departmentName(r.department)}</bdi>
          {r.start_date ? `، ${t("eventDay", { day: words.day(r.start_date) })}` : null}
        </p>
        <p className={cn("text-[14px] font-bold sm:hidden", !by && "text-ink-2 font-medium")}>{returned ? t("returned") : by ? th("has", { name: isolate(by.name) }) : th("nobody")}</p>
      </div>
      <span className="text-ink-2 text-[14px] max-sm:hidden">{returned ? t("returned") : by ? th("has", { name: isolate(by.name) }) : th("nobody")}</span>
      {mine && !by ? (
        <Button size="sm" variant="outline" className="relative z-10 pointer-coarse:h-11" onClick={onTake} disabled={take.isPending}>
          <Hand />
          {t("take")}
        </Button>
      ) : (
        <RowChevron />
      )}
    </li>
  );
}

function Done({ team }: { team: PipelineTeam }) {
  const t = useTranslations("tasks");
  const tj = useTranslations("journey");
  const words = useJourneyWords();
  const departmentName = useDepartmentName();
  const [size, setSize] = React.useState(DONE_PAGE);
  const { data, isFetching } = useRequestSlice({ team, teamStatuses: ["done"], page: 1, pageSize: size });
  if (!data?.total) return null;
  return (
    <details className="group/done bg-card border-line overflow-hidden rounded-xl border">
      <summary className="hover:bg-surface-2 flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 text-[16px] font-extrabold sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="bg-green-soft text-green-ink grid size-8 place-items-center rounded-full">
          <Check className="size-4" strokeWidth={3} aria-hidden="true" />
        </span>
        <span className="flex-1">{t("done", { count: data.total })}</span>
        <ChevronDown className="text-ink-3 size-5 transition-transform group-open/done:rotate-180" aria-hidden="true" />
      </summary>
      <ul className="border-line border-t">
        {data.items.map((r) => (
          <li key={r.id} className="border-line border-b last:border-b-0">
            <Link href={`/pipeline/requests/${r.id}`} className="group hover:bg-surface-2 focus-visible:outline-ring flex min-h-14 items-center gap-3 px-4 py-2 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-5">
              <span className="min-w-0 flex-1">
                <bdi className="cut-name block truncate text-[16px] font-bold">{r.title || tj("noTitle")}</bdi>
                <span className="text-ink-2 text-[14px]">
                  <bdi>{departmentName(r.department)}</bdi>
                  {stateOf(r, team)?.done_at ? `، ${words.day(stateOf(r, team)!.done_at!)}` : null}
                </span>
              </span>
              <RowChevron />
            </Link>
          </li>
        ))}
      </ul>
      {data.total > data.items.length ? (
        <div className="p-3 text-center">
          <Button variant="ghost" onClick={() => setSize((n) => n + DONE_PAGE)} disabled={isFetching}>
            {t("more")}
          </Button>
        </div>
      ) : null}
    </details>
  );
}
