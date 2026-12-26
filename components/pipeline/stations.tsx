"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, ChevronDown, CircleCheck, X, type LucideIcon } from "lucide-react";

import { STEP_ICON } from "@/components/event-line";
import { INK, IconTile, type Tone } from "@/components/gdg";
import { RequestRow } from "@/components/pipeline/request-list";
import { usePartyName, type Party, type PipelineRole } from "@/components/pipeline/roles";
import { useDepartmentName } from "@/components/pipeline/shared";
import { tabOf } from "@/components/pipeline/submit-bar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useRequestSlice } from "@/hooks/use-pipeline";
import { isolate, useTimeAgo } from "@/lib/format";
import { FORMS, REQUEST_STEPS, TEAM_STEPS, isTeamStep, type FormStep, type StepState } from "@/lib/journey";
import { cn } from "@/lib/utils";
import type { EventRequestDetail, PipelineTeam } from "@/lib/pipeline-types";

/**
 * A request is walked one step at a time, along the line at the top of its
 * page: the three forms the department writes, sending them, each team's own
 * work, and publishing. The request page shows one step at a time, so every
 * party has a place of its own, and when a step is finished the page moves on
 * with it. What the department writes for a team and what that team then does
 * are two steps, never one: that is what says whose job it is.
 *
 * Where a reader lands depends on who they are (`landingStep`): a team on its
 * own step, the department on whatever it still has to do, a super admin on
 * whatever the request is waiting on.
 */

export type RequestStep = (typeof REQUEST_STEPS)[number];

const isRequestStep = (value: string | null): value is RequestStep => (REQUEST_STEPS as readonly string[]).includes(value ?? "");

/** The step a missing field is filled in on. Dates have none: they live on the event. */
export function stepOfField(field: string): FormStep {
  return FORMS.find((f) => f.form === tabOf(field))?.step ?? "event";
}

const task = (request: EventRequestDetail, team: PipelineTeam) => request.tasks.find((t) => t.team === team);

/** Who a step belongs to, always: a team's work is the team's, everything else the department's. */
export function stepParty(request: EventRequestDetail, step: RequestStep): Party {
  return isTeamStep(step) ? { kind: "team", team: step } : { kind: "department", department: request.department };
}

/**
 * Where a reader lands, by who they are:
 *  1. a team whose turn it is: its own step;
 *  2. the requesting department on its turn: the first form with something
 *     missing, then sending; after Design returned it, the brief its notes are
 *     about; publishing once it is ready;
 *  3. a team that is not on turn: its own step, once the request reached it;
 *  4. anyone else (a super admin, a partner): whatever the request waits on.
 */
export function landingStep(request: EventRequestDetail, role: PipelineRole, firstMissing: FormStep | null): RequestStep {
  const stage = request.stage;
  if (stage === "cancelled") return "event";
  const status = (team: PipelineTeam) => task(request, team)?.status;
  // Even on a published event, a team whose task was reopened lands on its own step.
  for (const team of TEAM_STEPS) if (role.ownsTeam(team) && status(team) === "open") return team;
  if (stage === "published") return "publish";
  const writing: RequestStep = firstMissing ?? (stage === "returned" ? "design_brief" : "send");

  if (role.ownsDepartment(request.department.id)) {
    if (stage === "draft" || stage === "returned") return writing;
    if (stage === "ready") return "publish";
  }
  for (const team of role.ownTeams) if (status(team) && status(team) !== "brief") return team;

  if (stage === "draft" || stage === "returned") return writing;
  if (stage === "in_review") return status("design") === "open" ? "design" : "logistics";
  if (stage === "media") return "media";
  return "publish";
}

/* ------------------------------------------------------------------ hand-offs */

export type HandoffKind = "sent" | "resent" | "returned" | "designDone" | "logisticsDone" | "toMedia" | "mediaDone";

interface Snapshot {
  stage: EventRequestDetail["stage"];
  tasks: Partial<Record<PipelineTeam, string>>;
}

/** Without briefs: a form being written is no hand-over, and saving one must not move the page. */
const snapshotOf = (request: EventRequestDetail): Snapshot => ({
  stage: request.stage,
  tasks: Object.fromEntries(request.tasks.filter((t) => t.status !== "brief").map((t) => [t.team, t.status])),
});

/** What just happened between two versions of a request, as the one line worth saying about it. */
function handoffBetween(before: Snapshot, after: Snapshot): HandoffKind | null {
  if (before.stage === after.stage && JSON.stringify(before.tasks) === JSON.stringify(after.tasks)) return null;
  if (before.stage === "draft" && after.stage === "in_review") return "sent";
  if (before.stage === "returned" && after.stage === "in_review") return "resent";
  if (after.stage === "returned" && before.stage !== "returned") return "returned";
  if (after.stage === "media" && before.stage !== "media") return "toMedia";
  if (before.stage === "media" && after.stage === "ready") return "mediaDone";
  if (before.tasks.design !== "done" && after.tasks.design === "done") return "designDone";
  if (before.tasks.logistics !== "done" && after.tasks.logistics === "done") return "logisticsDone";
  return null;
}

/**
 * Which step is showing, kept in the URL (`?step=design`) so a reload or a
 * shared link keeps the place. When the request moves on (someone sends it,
 * a team finishes) the page goes with it to wherever the reader would now
 * land, and says what just happened there.
 */
export function useStepNav(request: EventRequestDetail, role: PipelineRole, firstMissing: FormStep | null) {
  const searchParams = useSearchParams();
  const landing = landingStep(request, role, firstMissing);
  const asked = searchParams.get("step");
  const [step, setStep] = React.useState<RequestStep>(() => (isRequestStep(asked) ? asked : landing));
  const [direction, setDirection] = React.useState<"forward" | "back" | null>(null);
  const [handoff, setHandoff] = React.useState<{ kind: HandoffKind; at: RequestStep } | null>(null);
  const lineRef = React.useRef<HTMLElement>(null);
  const stepRef = React.useRef(step);
  stepRef.current = step;

  const show = React.useCallback(
    (next: RequestStep, { scroll = true }: { scroll?: boolean } = {}) => {
      const from = stepRef.current;
      setDirection(REQUEST_STEPS.indexOf(next) >= REQUEST_STEPS.indexOf(from) ? "forward" : "back");
      setStep(next);
      // The native history API keeps Next's router in step without a navigation.
      const url = new URL(window.location.href);
      url.searchParams.set("step", next);
      window.history.replaceState(window.history.state, "", url);
      if (scroll) {
        const line = lineRef.current;
        // Only scroll when the line is out of sight: changing step at the top of the page must not jump.
        if (line && line.getBoundingClientRect().top < 64) line.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [],
  );

  /** A step picked by the reader: whatever was just said about another one is old news. */
  const go = React.useCallback(
    (next: RequestStep) => {
      setHandoff((current) => (current && current.at === next ? current : null));
      show(next);
    },
    [show],
  );

  const snapshot = snapshotOf(request);
  const key = `${snapshot.stage}|${TEAM_STEPS.map((team) => snapshot.tasks[team] ?? "-").join(",")}`;
  const previous = React.useRef({ key, snapshot, landing });
  React.useEffect(() => {
    const before = previous.current;
    previous.current = { key, snapshot, landing };
    if (before.key === key) return;
    const kind = handoffBetween(before.snapshot, snapshot);
    const next = before.landing !== landing ? landing : stepRef.current;
    if (kind) setHandoff({ kind, at: next });
    if (next !== stepRef.current) show(next);
    // `snapshot` and `landing` are read through `key`, which changes exactly when they do.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return {
    step,
    go,
    direction,
    lineRef,
    handoff: handoff && handoff.at === step ? handoff.kind : null,
    dismissHandoff: () => setHandoff(null),
  };
}

/* ------------------------------------------------------------------ inside a step */

/** The step showing: one at a time, sliding in from the side it was reached from. */
export function StepPanel({
  step,
  direction,
  children,
}: {
  step: RequestStep;
  direction: "forward" | "back" | null;
  children: React.ReactNode;
}) {
  return (
    <div key={step} data-direction={direction ?? undefined} className="animate-station flex min-w-0 flex-col gap-6">
      {children}
    </div>
  );
}

const TURN: Record<StepState, string> = {
  mine: "bg-yellow text-pill-ink",
  live: "bg-yellow text-pill-ink",
  back: "bg-red-soft text-red-ink",
  theirs: "bg-blue-soft text-blue-ink",
  done: "bg-green-soft text-green-ink",
  later: "bg-surface-3 text-ink-2",
};

/**
 * The top of a step: its name, whose job it is, and one line on what happens
 * here. The badge says one of four things and never mixes them: it is on you
 * now, it is with someone, it is done, or it comes to someone later.
 */
export function StepHead({
  step,
  request,
  state,
  mine,
  line,
}: {
  step: RequestStep;
  request: EventRequestDetail;
  state: StepState;
  /** Whether the step's party is the reader's own department or team. */
  mine: boolean;
  line: React.ReactNode;
}) {
  const t = useTranslations("pipeline.stations.turn");
  const tj = useTranslations("journey.steps");
  const partyName = usePartyName();
  const party = stepParty(request, step);
  const name = isolate(partyName(party));
  const Icon = STEP_ICON[step];
  const said =
    request.stage === "cancelled"
      ? t("cancelled")
      : state === "done"
        ? t("done")
        : state === "later"
          ? t(mine ? "laterYours" : "later", { name })
          : t(mine ? (party.kind === "team" ? "yourTeam" : "yours") : "theirs", { name });

  return (
    <header className="flex flex-col gap-1.5 pt-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="inline-flex items-center gap-2.5 text-[21px] leading-tight font-bold">
          <Icon className="text-ink-2 size-[22px] shrink-0" strokeWidth={2.2} aria-hidden="true" />
          {tj(step)}
        </h2>
        <span className={cn("inline-flex min-h-7 items-center rounded-full px-3 text-[13.5px] font-bold", request.stage === "cancelled" ? TURN.later : TURN[state === "theirs" && mine ? "mine" : state])}>{said}</span>
      </div>
      <p className="text-ink-2 max-w-[68ch] text-[14.5px] text-pretty">{line}</p>
    </header>
  );
}

/** "Sent to Design and Logistics": what just happened, said once, where the page moved to. */
export function Handoff({
  kind,
  request,
  ownsDepartment,
  onDismiss,
}: {
  kind: HandoffKind;
  request: EventRequestDetail;
  ownsDepartment: boolean;
  onDismiss: () => void;
}) {
  const t = useTranslations("pipeline.stations.handoff");
  const departmentName = useDepartmentName();
  const department = isolate(departmentName(request.department));
  const status = (team: PipelineTeam) => task(request, team)?.status;

  const title =
    kind === "sent" && !ownsDepartment ? t("sentFor", { department }) : t(kind);
  const body =
    kind === "sent"
      ? ownsDepartment
        ? t("sentBody")
        : t("sentForBody", { department })
      : kind === "returned"
        ? t("returnedBody", { department })
        : kind === "designDone"
          ? status("logistics") === "open"
            ? t("designDoneBody")
            : null
          : kind === "logisticsDone"
            ? status("design") === "open"
              ? t("logisticsDoneBody")
              : null
            : kind === "mediaDone"
              ? ownsDepartment
                ? t("mediaDoneBodyYours")
                : t("mediaDoneBody", { department })
              : kind === "resent"
                ? t("resentBody")
                : t("toMediaBody");
  const tone: Tone = kind === "returned" ? "red" : "green";

  return (
    <div
      role="status"
      className={cn(
        "animate-handoff flex items-start gap-3 rounded-lg px-3.5 py-3",
        tone === "red" ? "bg-red-soft text-red-ink" : "bg-green-soft text-green-ink",
      )}
    >
      <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-[15px] leading-snug font-bold">{title}</p>
        {body ? <p className="text-foreground/80 text-[13.5px] text-pretty">{body}</p> : null}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t("dismiss")}
        className="-me-1.5 -mt-1 grid size-9 shrink-0 place-items-center rounded-full opacity-70 transition-opacity outline-none hover:opacity-100 focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:size-11"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

/**
 * A step's job beside what it was given. On a desktop the brief sits in a
 * column of its own next to the job; on a phone it follows the job, or, where
 * the job is a long form (Logistics), folds into a line above it.
 */
export function StationColumns({
  main,
  aside,
  asideTitle,
  foldOnPhone = false,
  sideTop,
}: {
  main: React.ReactNode;
  aside: React.ReactNode;
  asideTitle: string;
  foldOnPhone?: boolean;
  /** First in the side column, above the context: the team's delivery points. */
  sideTop?: React.ReactNode;
}) {
  const t = useTranslations("pipeline.stations.context");
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
      {foldOnPhone ? (
        <details className="group bg-card ring-line rounded-xl ring-1 lg:hidden">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-[14px] font-bold [&::-webkit-details-marker]:hidden">
            {t("show")}
            <ChevronDown className="text-ink-2 size-[18px] transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="border-line flex flex-col gap-1 border-t px-4 pt-2 pb-4">{aside}</div>
        </details>
      ) : null}
      <div className="flex min-w-0 flex-col gap-6">{main}</div>
      <div className="flex min-w-0 flex-col gap-6">
        {sideTop}
        <aside
          aria-label={asideTitle}
          className={cn(
            "bg-card ring-line flex min-w-0 flex-col gap-1 rounded-xl px-4 pt-3 pb-4 ring-1 sm:px-5",
            foldOnPhone && "max-lg:hidden",
          )}
        >
          <h3 className="border-line border-b pb-2 text-base font-bold">{asideTitle}</h3>
          {aside}
        </aside>
      </div>
    </div>
  );
}

/** A quiet note inside a step for when there is nothing to do there (yet). */
export function StationNote({ tone = "neutral", icon, children }: { tone?: Tone; icon?: LucideIcon; children: React.ReactNode }) {
  return (
    <Card as="div" className="flex items-start gap-3 px-4 py-3.5">
      {icon ? <IconTile tone={tone} icon={icon} size="sm" /> : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1 text-[14px] text-pretty">{children}</div>
    </Card>
  );
}

/** Back and on along the steps, at the foot of one. */
export function StepNav({ step, onGo }: { step: RequestStep; onGo: (step: RequestStep) => void }) {
  const t = useTranslations("pipeline.stations");
  const tj = useTranslations("journey.steps");
  const i = REQUEST_STEPS.indexOf(step);
  const prev = REQUEST_STEPS[i - 1];
  const next = REQUEST_STEPS[i + 1];
  return (
    <nav className="border-line flex flex-wrap items-center justify-between gap-2 border-t pt-4">
      {prev ? (
        <Button variant="ghost" onClick={() => onGo(prev)} className="text-ink-2 hover:text-foreground">
          <ArrowLeft className="rtl:-scale-x-100" />
          {t("nav.prev", { station: tj(prev) })}
        </Button>
      ) : (
        <span />
      )}
      {next ? (
        <Button variant="outline" onClick={() => onGo(next)}>
          {t("nav.next", { station: tj(next) })}
          <ArrowRight className="rtl:-scale-x-100" />
        </Button>
      ) : null}
    </nav>
  );
}

/**
 * After a team finishes its part: the next request waiting on the same desk,
 * the one that has waited longest, one tap away. A team works a queue; the
 * way forward from a finished request is the next one, not the pipeline page.
 */
export function NextOnDesk({ team, currentId, role }: { team: PipelineTeam; currentId: string; role: PipelineRole }) {
  const t = useTranslations("pipeline.stations.next");
  const tt = useTranslations("pipeline.teams");
  const tv = useTranslations("pipeline.views");
  const timeAgo = useTimeAgo();
  const open = useRequestSlice({ team, teamStatuses: ["open"], pageSize: 50 });
  const next = (open.data?.items ?? [])
    .filter((r) => r.id !== currentId)
    .sort((a, b) => {
      const at = (r: typeof a) => r.task_states?.find((s) => s.team === team)?.opened_at ?? "";
      return at(a).localeCompare(at(b));
    })[0];
  const arrived = next?.task_states?.find((s) => s.team === team)?.opened_at;

  return (
    <section aria-labelledby="next-on-desk" className="flex flex-col gap-2">
      <div className="border-line flex min-h-10 items-end justify-between gap-3 border-b pb-2">
        <h3 id="next-on-desk" className="inline-flex items-center gap-2 text-base font-bold">
          <CircleCheck className={cn("size-[18px]", INK.green)} aria-hidden="true" />
          {t("title")}
        </h3>
        <Link
          href={`/pipeline/${team}`}
          className="text-ink-2 hover:text-foreground inline-flex min-h-8 items-center text-[13.5px] font-bold underline-offset-3 hover:underline"
        >
          {t("desk")}
        </Link>
      </div>
      {open.isPending ? (
        <div className="bg-surface-2 h-16 animate-pulse rounded-lg motion-reduce:animate-none" />
      ) : next ? (
        <>
          <p className="text-ink-2 text-[13.5px]">{t("body")}</p>
          <ul className="flex flex-col">
            <li>
              <RequestRow request={next} role={role} extra={arrived ? tv("arrived", { ago: timeAgo(arrived) }) : null} />
            </li>
          </ul>
        </>
      ) : (
        <p className="text-ink-2 py-3 text-[14px]">{t("clear", { team: tt(team) })}</p>
      )}
    </section>
  );
}
