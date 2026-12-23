"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";

import { YourTurn, waitingOnYou } from "@/components/dashboard/your-turn";
import { ListCard, ListEmpty } from "@/components/list-card";
import { INK, CellGrid, SectionHead } from "@/components/gdg";
import { RequestList, RequestRowsSkeleton } from "@/components/pipeline/request-list";
import { BehalfNote, TEAMS, isMyTurn, whoseTurn, type PipelineRole } from "@/components/pipeline/roles";
import { Button } from "@/components/ui/button";
import { useRequestSlice } from "@/hooks/use-pipeline";
import { isolate, useTimeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { EventRequestSummary, PipelineTeam, TaskState } from "@/lib/pipeline-types";

/** Every list of the page loads up to this many at once; past lists grow by a page at a time. */
const ALL = 100;
const PAST_PAGE = 10;

function stateOf(request: EventRequestSummary, team: PipelineTeam): TaskState | undefined {
  return request.task_states?.find((s) => s.team === team);
}

/** Oldest first by when the team got it: the one that has waited longest leads. */
function byArrival(team: PipelineTeam) {
  return (a: EventRequestSummary, b: EventRequestSummary) =>
    (stateOf(a, team)?.opened_at ?? "").localeCompare(stateOf(b, team)?.opened_at ?? "");
}

/** The past, newest first, a page at a time. */
function PastSection({
  id,
  title,
  params,
  role,
  showDepartment,
  empty,
  extra,
}: {
  id: string;
  title: string;
  params: Parameters<typeof useRequestSlice>[0];
  role: PipelineRole;
  showDepartment: boolean;
  empty: string;
  extra?: (request: EventRequestSummary) => React.ReactNode;
}) {
  const t = useTranslations("pipeline.views");
  const [size, setSize] = React.useState(PAST_PAGE);
  const past = useRequestSlice({ ...params, page: 1, pageSize: size });
  const total = past.data?.total ?? 0;

  return (
    <section aria-labelledby={id}>
      <SectionHead
        id={id}
        title={title}
        count={total || undefined}
      />
      <RequestList
        items={past.data?.items}
        isPending={past.isPending}
        empty={empty}
        role={role}
        showDepartment={showDepartment}
        extra={extra}
      />
      {total > (past.data?.items.length ?? 0) ? (
        <Button
          variant="outline"
          className="mt-3"
          onClick={() => setSize((n) => Math.min(n + PAST_PAGE, ALL))}
          disabled={past.isFetching}
       >
          {t("showMore", { count: Math.min(PAST_PAGE, total - (past.data?.items.length ?? 0)) })}
        </Button>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------------ department */

/**
 * The caller's own department(s): what is waiting on them (fix, finish,
 * re-date, publish), what is with the teams, and what is over.
 */
export function DepartmentView({ role }: { role: PipelineRole }) {
  const t = useTranslations("pipeline.views");
  const departmentIds = [...role.ownDepartmentIds].sort((a, b) => a - b);
  const several = departmentIds.length > 1;
  const active = useRequestSlice({ departmentIds, state: "active", pageSize: ALL }, { enabled: departmentIds.length > 0 });

  if (!departmentIds.length) {
    return (
      <ListCard>
        <ListEmpty>{t("department.noneSuperAdmin")}</ListEmpty>
      </ListCard>
    );
  }

  const items = active.data?.items ?? [];
  const waiting = waitingOnYou(items);
  const waitingIds = new Set(waiting.map((w) => w.request.id));
  const withTeams = items.filter((r) => !waitingIds.has(r.id));
  const lost = new Set(waiting.filter((w) => w.why === "lost").map((w) => w.request.id));
  const more = waiting.slice(1).map((w) => w.request);

  return (
    <div className="flex flex-col gap-7">
      <YourTurn waiting={waiting} isPending={active.isPending} showMore={false} />

      {more.length ? (
        <section aria-labelledby="dept-waiting">
          <SectionHead id="dept-waiting" title={t("department.waitingMore")} count={more.length} countTone="yellow" />
          <RequestList
            items={more}
            isPending={false}
            empty=""
            role={role}
            showDepartment={several}
            // Its chip only says draft.
            extra={(r) => (lost.has(r.id) ? <span className={cn("font-bold", INK.red)}>{t("department.datesLost")}</span> : null)}
          />
        </section>
      ) : null}

      <section aria-labelledby="dept-teams">
        <SectionHead id="dept-teams" title={t("department.withTeams")} count={withTeams.length || undefined} />
        <RequestList
          items={withTeams}
          isPending={active.isPending}
          empty={t("department.withTeamsNone")}
          role={role}
          showDepartment={several}
        />
      </section>

      <PastSection
        id="dept-past"
        title={t("past")}
        params={{ departmentIds, state: "past" }}
        role={role}
        showDepartment={several}
        empty={t("department.pastNone")}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ team desk */

/**
 * One team's desk: what is waiting on the team, what Design sent back, and
 * what the team has finished. A super admin who is not on the team sees it as
 * the team's desk, not their own: the counts stay quiet and a note says who
 * the work belongs to.
 */
export function DeskView({ team, role }: { team: PipelineTeam; role: PipelineRole }) {
  const t = useTranslations("pipeline.views");
  const tt = useTranslations("pipeline.teams");
  const timeAgo = useTimeAgo();
  const own = role.ownsTeam(team);
  const open = useRequestSlice({ team, teamStatuses: ["open", "returned"], pageSize: ALL });
  const items = open.data?.items ?? [];
  const waiting = items.filter((r) => stateOf(r, team)?.status === "open").sort(byArrival(team));
  const returned = items.filter((r) => stateOf(r, team)?.status === "returned").sort(byArrival(team));
  const name = tt(team);

  return (
    <div className="flex flex-col gap-7">
      {!own ? <BehalfNote>{t("desk.overseen", { team: isolate(name) })}</BehalfNote> : null}

      <section aria-labelledby={`${team}-waiting`}>
        <SectionHead
          id={`${team}-waiting`}
          title={own ? t("desk.waitingYours") : t("desk.waiting", { team: name })}
          count={waiting.length || undefined}
          countTone={own ? "yellow" : undefined}
        />
        <RequestList
          items={waiting}
          isPending={open.isPending}
          empty={own ? t("desk.waitingNoneYours") : t("desk.waitingNone", { team: name })}
          role={role}
          extra={(r) => {
            const at = stateOf(r, team)?.opened_at;
            return at ? t("arrived", { ago: timeAgo(at) }) : null;
          }}
        />
      </section>

      {team === "design" && (returned.length || open.isPending) ? (
        <section aria-labelledby="design-returned">
          <SectionHead id="design-returned" title={t("desk.returned")} count={returned.length || undefined} />
          <p className="text-ink-2 -mt-1 mb-2 text-[13px]">{t("desk.returnedHint")}</p>
          <RequestList items={returned} isPending={open.isPending} empty="" role={role} />
        </section>
      ) : null}

      <PastSection
        id={`${team}-done`}
        title={own ? t("desk.doneYours") : t("desk.done", { team: name })}
        params={{ team, teamStatuses: ["done"] }}
        role={role}
        showDepartment
        empty={t("desk.doneNone")}
        extra={(r) => {
          const at = stateOf(r, team)?.done_at;
          return at ? <span className={INK.green}>{t("doneAgo", { ago: timeAgo(at) })}</span> : null;
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ the whole club */

/**
 * A super admin's view of everything: each team's queue on its own, then what
 * waits on departments, then the past. Nothing here is marked as theirs; the
 * point is to see who has what, and open a desk to step in.
 */
export function ClubView({ role, onOpenView }: { role: PipelineRole; onOpenView: (view: PipelineTeam | "department") => void }) {
  const t = useTranslations("pipeline.views");
  const tt = useTranslations("pipeline.teams");
  const timeAgo = useTimeAgo();
  const active = useRequestSlice({ state: "active", pageSize: ALL });
  const items = React.useMemo(() => active.data?.items ?? [], [active.data]);

  const byTeam = React.useMemo(() => {
    const out = Object.fromEntries(TEAMS.map((team) => [team, [] as EventRequestSummary[]])) as Record<PipelineTeam, EventRequestSummary[]>;
    for (const r of items) {
      const turn = whoseTurn(r);
      if (turn?.kind === "teams") for (const team of turn.teams) out[team].push(r);
    }
    for (const team of TEAMS) out[team].sort(byArrival(team));
    return out;
  }, [items]);
  const onDepartments = React.useMemo(() => waitingOnYou(items.filter((r) => whoseTurn(r)?.kind === "department")), [items]);
  const yours = items.filter((r) => isMyTurn(role, r)).length;

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-3">
        {active.isPending ? (
          <RequestRowsSkeleton rows={1} />
        ) : (
          <CellGrid className="grid-cols-2 sm:grid-cols-4">
            {[
              ...TEAMS.map((team) => ({ key: team, label: tt(team), count: byTeam[team].length })),
              { key: "departments" as const, label: t("club.departments"), count: onDepartments.length },
            ].map((cell) => (
              <a
                key={cell.key}
                href={`#club-${cell.key}`}
                className="bg-card hover:bg-surface-2 focus-visible:outline-ring flex min-h-16 flex-col justify-center gap-0.5 px-4 py-3 outline-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2"
              >
                <b className={cn("tabular text-[24px] leading-tight font-bold", !cell.count && "text-ink-3")}>{cell.count}</b>
                <span className="text-ink-2 text-[13px]">{t("club.waitingOn", { name: cell.label })}</span>
              </a>
            ))}
          </CellGrid>
        )}
        {yours ? <p className="text-ink-2 text-[14px]">{t("club.yoursToo", { count: yours })}</p> : null}
      </div>

      {TEAMS.map((team) => {
        const list = byTeam[team];
        return (
          <section key={team} id={`club-${team}`} aria-labelledby={`club-${team}-head`} className="scroll-mt-24">
            <SectionHead
              id={`club-${team}-head`}
              title={t("club.teamQueue", { team: tt(team) })}
              count={list.length || undefined}
              action={
                <button
                  type="button"
                  onClick={() => onOpenView(team)}
                  className="text-ink-2 hover:text-foreground focus-visible:outline-ring inline-flex min-h-8 items-center gap-0.5 rounded-md text-[14px] outline-none focus-visible:outline-2 pointer-coarse:min-h-11"
               >
                  {t("club.openDesk", { team: tt(team) })}
                  <ChevronRight className="size-4 rtl:-scale-x-100" aria-hidden="true" />
                </button>
              }
            />
            <RequestList
              items={list}
              isPending={active.isPending}
              empty={t("club.teamClear", { team: tt(team) })}
              role={role}
              extra={(r) => {
                const at = stateOf(r, team)?.opened_at;
                return at ? t("arrived", { ago: timeAgo(at) }) : null;
              }}
            />
          </section>
        );
      })}

      <section id="club-departments" aria-labelledby="club-departments-head" className="scroll-mt-24">
        <SectionHead
          id="club-departments-head"
          title={t("club.departmentQueue")}
          count={onDepartments.length || undefined}
        />
        <RequestList
          items={onDepartments.map((w) => w.request)}
          isPending={active.isPending}
          empty={t("club.departmentsClear")}
          role={role}
        />
      </section>

      <PastSection
        id="club-past"
        title={t("past")}
        params={{ state: "past" }}
        role={role}
        showDepartment
        empty={t("club.pastNone")}
      />
    </div>
  );
}
