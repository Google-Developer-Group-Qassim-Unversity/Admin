"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  Ban,
  CalendarCheck,
  CalendarPlus,
  Check,
  CircleDashed,
  Hourglass,
  MoreHorizontal,
  PencilLine,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { EventHeader } from "@/components/event-header";
import { TaskHolder } from "@/components/pipeline/task-holder";
import { StateCard, INK, StateDot, SectionHead } from "@/components/gdg";
import { AmendSheet } from "@/components/pipeline/amend-sheet";
import { BookingCalendar } from "@/components/pipeline/booking-calendar";
import { useDayPicker } from "@/hooks/use-day-picker";
import { useBookOver } from "@/components/pipeline/override-dialog";
import { Countdown } from "@/components/pipeline/countdown";
import { DesignBriefForm, LogisticsBriefForm } from "@/components/pipeline/brief-forms";
import { DesignBriefSummary, EventFacts, LogisticsBriefSummary } from "@/components/pipeline/brief-summaries";
import { DesignPoster } from "@/components/pipeline/design-poster";
import { DesignTemplate, TeamExtras, TeamPointsCard } from "@/components/pipeline/delivery-points";
import { DetailsForm } from "@/components/pipeline/details-form";
import { DraftSaveProvider } from "@/components/pipeline/draft-autosave";
import { MissingProvider, focusField } from "@/components/pipeline/form-kit";
import { LogisticsConfirmation } from "@/components/pipeline/logistics-confirmation";
import { MediaJob, MediaReceives, MediaShared } from "@/components/pipeline/media-desk";
import { NotionLink, NotionMark } from "@/components/pipeline/notion-link";
import { EventPreview, EventSettings, hasOnlineDay } from "@/components/pipeline/event-preview";
import { PublishPanel } from "@/components/pipeline/publish-panel";
import { RequestHistory } from "@/components/pipeline/request-history";
import {
  BehalfFrame,
  BehalfNote,
  RoleProvider,
  useBehalfOf,
  usePipelineRole,
  whoseTurn,
  type PipelineRole,
} from "@/components/pipeline/roles";
import { isBookable, TEAM_ICON, useDepartmentName, useFormatDays } from "@/components/pipeline/shared";
import {
  Handoff,
  NextOnDesk,
  StationColumns,
  StationNote,
  StepHead,
  StepNav,
  StepPanel,
  stepOfField,
  stepParty,
  useStepNav,
  type RequestStep,
} from "@/components/pipeline/stations";
import { AllFilled, DraftBar, PartFilled, useFieldLabel } from "@/components/pipeline/submit-bar";
import { PenaltyNote, ReturnedNotice } from "@/components/pipeline/team-actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { useCancelRequest, useDeleteRequest, usePipelineRequest, useRedate } from "@/hooks/use-pipeline";
import { useAccess } from "@/hooks/use-access";
import { useEvent } from "@/hooks/use-event";
import { useReader } from "@/hooks/use-journeys";
import {
  FORMS,
  REQUEST_STEPS,
  isFormStep,
  journeyOfEvent,
  journeyOfRequest,
  lineOfRequest,
  type FormStep,
  type Line,
  type StepState,
} from "@/lib/journey";
import { ApiRequestError } from "@/lib/api/errors";
import { isolate, useFormatters, useListFormat, useTimeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import type { EventRequestDetail, PipelineMe, PipelineTeam } from "@/lib/pipeline-types";

/** The steps of the event itself, once it is out. */
const EVENT_PATHS = { applicants: "/responses", attendance: "/attendance", points: "/points", wrap: "/content" } as const;

const FORM_PANEL = "panel";

/**
 * One request: what it is and whose turn it is, on the line at the top, then
 * its steps one at a time. Each party works in its own step; the page lands
 * each reader on theirs and moves on with the request as it is handed over. A
 * draft gets a bar that stays above the thumb and walks the forms in order,
 * ending in Send.
 */
export function RequestView({ id, me }: { id: string; me: PipelineMe }) {
  const t = useTranslations("pipeline.request");
  const { data: request, isPending, error } = usePipelineRequest(id);

  if (isPending) {
    return (
      <div className="flex flex-col gap-5">
        <Skeleton className="h-[380px] w-full rounded-4xl" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }
  if (error || !request) {
    const notTheirs = error instanceof ApiRequestError && error.isNotAllowed;
    return (
      <Card>
        <EmptyState
          size="page"
          mood="lost"
          title={t(notTheirs ? "notYours" : "notFound")}
          action={
            <Button asChild variant="outline">
              <Link href="/events">
                <ArrowLeft className="rtl:-scale-x-100" />
                {t("back")}
              </Link>
            </Button>
          }
        >
          {error && !notTheirs ? <span className="text-red-ink">{error.message}</span> : null}
        </EmptyState>
      </Card>
    );
  }

  return (
    <DraftSaveProvider>
      <RequestBody request={request} me={me} />
    </DraftSaveProvider>
  );
}

interface StepContext {
  request: EventRequestDetail;
  me: PipelineMe;
  role: PipelineRole;
  /** Where the step showing stands. */
  state: StepState;
  /** Whether the step belongs to the reader's own department or team. */
  mine: boolean;
  /** Whether the reader is the requesting department (not a super admin stepping in). */
  ownsDepartment: boolean;
  /** What stands above a form: what it still needs, or that everything is filled in. */
  status: React.ReactNode;
  onJump: (field: string) => void;
}

function RequestBody({ request, me }: { request: EventRequestDetail; me: PipelineMe }) {
  const tj = useTranslations("journey.steps");
  // Missing fields turn red only after someone tries to submit.
  const [shown, setShown] = React.useState(false);

  const { can } = useAccess();
  const role = usePipelineRole(me);
  const ownsDepartment = role.ownsDepartment(request.department.id);
  const canAct = can("pipeline.request", request.department.id) || Boolean(request.actions.can_redate);
  const isDraft = request.stage === "draft";
  const isReturned = request.stage === "returned";
  const holdRanOut = isDraft && !!request.hold_expires_at && request.hold_expires_at <= request.now;
  const lostDates = (!request.start_date || holdRanOut) && canAct && !["published", "cancelled"].includes(request.stage);
  const showBar = request.can_edit && ((isDraft && canAct) || (isReturned && request.actions.can_resubmit));
  // The dates card already says when dates are what's missing.
  const missing = lostDates ? request.missing.filter((f) => f !== "dates") : request.missing;
  const showMissing = request.can_edit && canAct && (isDraft || (isReturned && missing.length > 0));
  const holding = isDraft && canAct && !!request.hold_expires_at && !holdRanOut;

  const left = React.useMemo(() => {
    const out: Record<FormStep, string[]> = { event: [], design_brief: [], logistics_brief: [] };
    if (showMissing) for (const field of missing) if (field !== "dates") out[stepOfField(field)].push(field);
    return out;
  }, [missing, showMissing]);
  // Logistics' form isn't finished while the days have no mode, though its fields can't say so yet.
  const formsLeft = FORMS.filter((f) => request.forms_left.includes(f.form)).map((f) => f.step);
  const nav = useStepNav(request, role, FORMS.find((f) => left[f.step].length)?.step ?? formsLeft[0] ?? null);
  const { reader } = useReader();
  const [now] = React.useState(() => Date.now());
  const line = lineOfRequest(request, reader, now);
  const party = stepParty(request, nav.step);
  const mine = party.kind === "team" ? role.ownsTeam(party.team) : ownsDepartment;
  // The line shows one form at a time as the next to do, but all three are open to whoever writes them.
  const writing = isFormStep(nav.step) && request.can_edit && line[nav.step] === "later";
  const state: StepState = writing ? (mine ? "mine" : "theirs") : (line[nav.step] ?? "later");

  const jump = (field: string) => {
    if (field === "dates") {
      document.getElementById("request-dates")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const target = stepOfField(field);
    if (target !== nav.step) nav.go(target);
    // The step has to be on screen before its field can scroll into view.
    window.setTimeout(() => focusField(field), target === nav.step ? 0 : 140);
  };

  const onIncomplete = (fields: string[]) => {
    setShown(true);
    if (fields[0]) jump(fields[0]);
  };

  // A draft is filled in form by form: the bar's Next walks to the following one.
  const formIndex = FORMS.findIndex((f) => f.step === nav.step);
  const nextForm = isDraft && formIndex >= 0 ? (FORMS[formIndex + 1]?.step ?? null) : null;

  // What stands where the missing fields were once a form has none: the form that
  // still needs something (the next one, else an earlier one), or sending.
  const partDone = isDraft && showBar && formIndex >= 0 && !formsLeft.includes(FORMS[formIndex].step);
  const goNext = FORMS.slice(formIndex + 1).concat(FORMS.slice(0, Math.max(formIndex, 0))).find((f) => formsLeft.includes(f.step))?.step ?? null;

  const context: StepContext = {
    request, me,
    role,
    state,
    mine,
    ownsDepartment,
    onJump: jump,
    status:
      isDraft && showBar && !request.missing.length ? (
        <AllFilled request={request} onIncomplete={onIncomplete} />
      ) : partDone ? (
        <PartFilled part={tj(nav.step)} left={formsLeft.map((step) => tj(step))} next={goNext && tj(goNext)} onGo={() => (goNext ? nav.go(goNext) : jump("dates"))} />
      ) : isFormStep(nav.step) ? (
        <MissingHere missing={left[nav.step]} shown={shown} onJump={jump} />
      ) : null,
  };

  return (
    <RoleProvider role={role}>
      <MissingProvider missing={request.missing} shown={shown}>
        <div className={cn("flex flex-col gap-5", showBar && "max-md:pb-40")}>
          <RequestHeader
            request={request}
            me={me}
            looking={nav.step}
            lineRef={nav.lineRef}
            onStep={nav.go}
          />
          <OversightNote request={request} role={role} />
          {holding ? <HoldLine request={request} /> : null}

          {request.stage === "cancelled" ? <CancelledCard request={request} /> : null}
          {lostDates ? <Redate request={request} me={me} /> : null}
          {isReturned ? <ReturnedNotice request={request} /> : null}
          <PenaltyNote request={request} />

          <StepPanel step={nav.step} direction={nav.direction}>
            {nav.handoff ? (
              <Handoff kind={nav.handoff} request={request} ownsDepartment={ownsDepartment} onDismiss={nav.dismissHandoff} />
            ) : null}
            {nav.step === "event" ? <EventStep {...context} /> : null}
            {nav.step === "design_brief" || nav.step === "logistics_brief" ? <BriefStep step={nav.step} {...context} /> : null}
            {nav.step === "send" ? <SendStep left={left} shown={shown} {...context} /> : null}
            {nav.step === "design" ? <DesignStep {...context} /> : null}
            {nav.step === "logistics" ? <LogisticsStep {...context} /> : null}
            {nav.step === "media" ? <MediaStep {...context} /> : null}
            {nav.step === "publish" ? <PublishStep {...context} /> : null}
            {/* A draft's bar walks its forms; everywhere else the steps are walked from here. */}
            {showBar && isDraft && formIndex >= 0 ? null : <StepNav step={nav.step} onGo={nav.go} />}
          </StepPanel>

          <RequestHistory request={request} />

          {showBar ? (
            <DraftBar
              request={request}
              onIncomplete={onIncomplete}
              next={nextForm ? { label: tj(nextForm), onGo: () => nav.go(nextForm) } : null}
            />
          ) : null}
        </div>
      </MissingProvider>
    </RoleProvider>
  );
}

/** What the department still has to fill in on this form, as chips that jump to each field. */
function MissingHere({ missing, shown, onJump }: { missing: string[]; shown: boolean; onJump: (field: string) => void }) {
  const t = useTranslations("pipeline.stations");
  const label = useFieldLabel();
  if (!missing.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={cn("me-1 text-[13px] font-bold", shown ? INK.red : INK.yellow)}>{t("missingHere")}</span>
      {missing.map((field) => (
        <button
          key={field}
          type="button"
          onClick={() => onJump(field)}
          className={cn(
            "tap-area focus-visible:outline-ring inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-[13px] font-bold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-10",
            shown ? "bg-red-soft text-red-ink" : "bg-yellow-soft text-yellow-ink",
          )}
        >
          <CircleDashed className="size-3.5" aria-hidden="true" />
          {label(field)}
        </button>
      ))}
    </div>
  );
}

/** "Sent by Ibrahim 2 days ago": a person and a time, for a step's line. */
function useWhoWhen() {
  const timeAgo = useTimeAgo();
  return (name: string | null | undefined, at: string | null | undefined) => ({
    name: isolate(name ?? "-"),
    ago: timeAgo(at),
  });
}

function EventStep({ request, state, mine, ownsDepartment, status }: StepContext) {
  const t = useTranslations("pipeline.stations.head.event");
  const departmentName = useDepartmentName();
  const whoWhen = useWhoWhen();
  const department = isolate(departmentName(request.department));
  const line =
    request.stage === "cancelled"
      ? t("cancelled")
      : request.stage === "draft"
        ? ownsDepartment
          ? t("filling")
          : t("fillingFor", { department })
        : request.stage === "returned"
          ? ownsDepartment
            ? t("returned")
            : t("returnedFor", { department })
          : t("sent", whoWhen(request.submitted_by?.name ?? request.requested_by.name, request.submitted_at));

  return (
    <>
      <StepHead step="event" request={request} state={state} mine={mine} line={line} />
      {status}
      {request.can_edit ? (
        <div className={FORM_PANEL}>
          <DetailsForm request={request} />
        </div>
      ) : (
        <div className={cn(FORM_PANEL, "pt-2 sm:pt-3")}>
          <EventFacts request={request} full />
        </div>
      )}
    </>
  );
}

/** What the department writes for a team: its form while it can still change, what was sent after. */
function BriefStep({ step, request, state, mine, ownsDepartment, status, onJump }: StepContext & { step: "design_brief" | "logistics_brief" }) {
  const t = useTranslations(`pipeline.stations.head.${step}`);
  const departmentName = useDepartmentName();
  const whoWhen = useWhoWhen();
  const department = isolate(departmentName(request.department));
  const design = step === "design_brief";
  const line = request.can_edit
    ? design && request.stage === "returned"
      ? ownsDepartment
        ? t("returned")
        : t("returnedFor", { department })
      : ownsDepartment
        ? t("filling")
        : t("fillingFor", { department })
    : request.submitted_at
      ? t("sent", whoWhen(request.submitted_by?.name ?? request.requested_by.name, request.submitted_at))
      : t("fillingFor", { department });
  return (
    <>
      <StepHead step={step} request={request} state={state} mine={mine} line={line} />
      {status}
      <div className={cn(FORM_PANEL, !request.can_edit && "pt-2 sm:pt-3")}>
        {request.can_edit ? (
          design ? (
            <DesignBriefForm request={request} />
          ) : (
            // Its questions depend on each day's mode, which is set with the event's details.
            <LogisticsBriefForm request={request} onGoToDetails={() => onJump("details.day_modes")} />
          )
        ) : design ? (
          <DesignBriefSummary request={request} />
        ) : (
          <LogisticsBriefSummary request={request} />
        )}
      </div>
    </>
  );
}

/** Sending: what is left in each form, or the button; then what each team was sent. */
function SendStep({ request, state, mine, ownsDepartment, status, left, shown, onJump }: StepContext & { left: Record<FormStep, string[]>; shown: boolean }) {
  const t = useTranslations("pipeline.stations.head.send");
  const tj = useTranslations("journey.steps");
  const departmentName = useDepartmentName();
  const whoWhen = useWhoWhen();
  const department = isolate(departmentName(request.department));
  const sent = !request.can_edit && !!request.submitted_at;
  const line = sent
    ? t("sent", whoWhen(request.submitted_by?.name ?? request.requested_by.name, request.submitted_at))
    : ownsDepartment
      ? t("yours")
      : t("theirs", { department });
  const waiting = FORMS.filter((f) => left[f.step].length);
  return (
    <>
      <StepHead step="send" request={request} state={state} mine={mine} line={line} />
      {status}
      {waiting.length ? (
        <ul className={cn(FORM_PANEL, "flex flex-col gap-5")}>
          {waiting.map((f) => (
            <li key={f.step} className="flex flex-col gap-2">
              <h3 className="text-base font-bold">{tj(f.step)}</h3>
              <MissingHere missing={left[f.step]} shown={shown} onJump={onJump} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-3">
          {FORMS.map((f) => (
            <section key={f.step} aria-labelledby={`sent-${f.step}`} className={FORM_PANEL}>
              <h3 id={`sent-${f.step}`} className="border-line mb-3 border-b pb-2 text-base font-bold">
                {tj(f.step)}
              </h3>
              {f.form === "event" ? <EventFacts request={request} /> : f.form === "design" ? <DesignBriefSummary request={request} /> : <LogisticsBriefSummary request={request} />}
            </section>
          ))}
        </div>
      )}
    </>
  );
}

/** The line under a team step's name, by where its part stands and whose it is. */
function useTeamLine(request: EventRequestDetail, team: PipelineTeam, mine: boolean) {
  const t = useTranslations("pipeline.stations.head");
  const departmentName = useDepartmentName();
  const whoWhen = useWhoWhen();
  const timeAgo = useTimeAgo();
  const task = request.tasks.find((x) => x.team === team);

  if (task?.status === "done") return t(`${team}.done`, whoWhen(task.done_by?.name, task.done_at));
  if (task?.status === "open") return mine ? t(`${team}.yours`) : t(`${team}.working`, { ago: timeAgo(task.opened_at) });
  if (task?.status === "returned") return t("design.sentBack");
  return t(`${team}.later`, { department: isolate(departmentName(request.department)) });
}

/** Beside a team's job: what the department asked of that team, and the event in brief. */
function AskedFor({ request, brief }: { request: EventRequestDetail; brief: React.ReactNode }) {
  const t = useTranslations("pipeline.stations.context");
  return (
    <div className="flex flex-col gap-6 pt-2">
      {brief}
      <section className="flex flex-col gap-2">
        <h4 className="border-line border-b pb-1.5 text-[14px] font-bold">{t("event")}</h4>
        <EventFacts request={request} />
      </section>
    </div>
  );
}

function DesignStep({ request, role, state, mine }: StepContext) {
  const t = useTranslations("pipeline.stations");
  const tp = useTranslations("pipeline.poster");
  const departmentName = useDepartmentName();
  const line = useTeamLine(request, "design", mine);
  const task = request.tasks.find((x) => x.team === "design");
  const status = task?.status;
  const posterUrl = task?.deliverable?.poster_url as string | undefined;
  const head = <StepHead step="design" request={request} state={state} mine={mine} line={line} />;

  // Nothing has reached Design yet, or it is back with the department.
  if (!status || status === "brief" || status === "returned") return head;

  const posterShows = request.actions.can_upload_poster || !!posterUrl;
  return (
    <>
      {head}
      <TaskHolder request={request} team="design" mine={role.ownsTeam("design")} />
      <StationColumns
        asideTitle={t("context.asked", { department: isolate(departmentName(request.department)) })}
        aside={<AskedFor request={request} brief={<DesignBriefSummary request={request} />} />}
        sideTop={<TeamPointsCard request={request} team="design" />}
        main={
          <>
            {posterShows ? (
              <DesignPoster request={request} extra={<DesignTemplate request={request} />} />
            ) : (
              <>
                <StationNote tone="blue" icon={TEAM_ICON.design}>
                  <p className="font-bold">{tp("title")}</p>
                  <p className="text-ink-2">{tp("viewHint")}</p>
                </StationNote>
                <DesignTemplate request={request} />
              </>
            )}
            {status === "done" && role.ownsTeam("design") ? <NextOnDesk team="design" currentId={request.id} role={role} /> : null}
          </>
        }
      />
    </>
  );
}

function LogisticsStep({ request, me, role, state, mine }: StepContext) {
  const t = useTranslations("pipeline.stations");
  const departmentName = useDepartmentName();
  const line = useTeamLine(request, "logistics", mine);
  const task = request.tasks.find((x) => x.team === "logistics");
  const status = task?.status;
  const head = <StepHead step="logistics" request={request} state={state} mine={mine} line={line} />;

  if (!status || status === "brief") return head;

  const confirming = request.actions.complete.includes("logistics");
  const shows = confirming || (status === "done" && !!task?.deliverable);
  return (
    <>
      {head}
      <TaskHolder request={request} team="logistics" mine={role.ownsTeam("logistics")} />
      <StationColumns
        // The confirmation is a long form: on a phone the brief folds into a line above it.
        foldOnPhone={confirming}
        asideTitle={t("context.asked", { department: isolate(departmentName(request.department)) })}
        aside={<AskedFor request={request} brief={<LogisticsBriefSummary request={request} />} />}
        sideTop={<TeamPointsCard request={request} team="logistics" />}
        main={
          <>
            {shows ? (
              <LogisticsConfirmation request={request} me={me} />
            ) : (
              <StationNote tone="blue" icon={TEAM_ICON.logistics}>
                <p className="font-bold">{t("receives.confirmed")}</p>
                <p className="text-ink-2">{line}</p>
              </StationNote>
            )}
            <TeamExtras request={request} team="logistics" />
            {status === "done" && role.ownsTeam("logistics") ? <NextOnDesk team="logistics" currentId={request.id} role={role} /> : null}
          </>
        }
      />
    </>
  );
}

function MediaStep({ request, role, state, mine }: StepContext) {
  const t = useTranslations("pipeline.stations");
  const line = useTeamLine(request, "media", mine);
  const status = request.tasks.find((x) => x.team === "media")?.status;

  return (
    <>
      <StepHead step="media" request={request} state={state} mine={mine} line={line} />
      <TaskHolder request={request} team="media" mine={role.ownsTeam("media")} />
      <StationColumns
        asideTitle={t("context.event")}
        sideTop={<TeamPointsCard request={request} team="media" />}
        aside={
          <div className="pt-2">
            <EventFacts request={request} />
          </div>
        }
        main={
          <>
            <MediaJob request={request} />
            <MediaShared request={request} />
            <TeamExtras request={request} team="media" />
            <MediaReceives request={request} />
            {status === "done" && role.ownsTeam("media") ? <NextOnDesk team="media" currentId={request.id} role={role} /> : null}
          </>
        }
      />
    </>
  );
}

function PublishStep({ request, state, mine, ownsDepartment }: StepContext) {
  const t = useTranslations("pipeline.stations");
  const departmentName = useDepartmentName();
  const whoWhen = useWhoWhen();
  const department = isolate(departmentName(request.department));
  const event = request.event;
  // From submit until it is published, the step holds the request's draft event.
  const holding = !!event && request.stage !== "published" && request.stage !== "cancelled";
  const line =
    request.stage === "cancelled"
      ? t("head.publish.cancelled")
      : request.stage === "published"
        ? t("head.publish.published", whoWhen(request.published_by?.name, request.published_at))
        : request.stage === "ready"
          ? ownsDepartment
            ? t("head.publish.readyYours")
            : t("head.publish.ready", { department })
          : ownsDepartment
            ? holding
              ? t("head.publish.prepareYours")
              : t("head.publish.laterYours")
            : t("head.publish.later", { department });

  return (
    <>
      <StepHead step="publish" request={request} state={state} mine={mine} line={line} />
      {holding && event ? (
        // Ready: publishing comes first. Before that, setting it up does. Wide: the preview stays beside them.
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
          {request.stage === "ready" ? (
            <div className="min-w-0 lg:col-start-1">
              <PublishPanel request={request} />
            </div>
          ) : null}
          <div className="min-w-0 lg:col-start-1">
            <EventSettings request={request} event={event} />
          </div>
          <div className="min-w-0 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:self-start">
            <EventPreview request={request} event={event} />
          </div>
          {request.stage !== "ready" ? (
            <div className="min-w-0 lg:col-start-1">
              <PublishPanel request={request} />
            </div>
          ) : null}
          <div className="min-w-0 lg:col-start-1">
            <PublishChecklist request={request} />
          </div>
        </div>
      ) : (
        <>
          <PublishPanel request={request} />
          {request.stage !== "published" && request.stage !== "cancelled" ? <PublishChecklist request={request} /> : null}
        </>
      )}
      <MediaShared request={request} />
    </>
  );
}

/**
 * What goes out to members, who handed each part over and when: the poster,
 * the confirmed dates and place, and Media's part. Each part changes at its
 * own step, never here.
 */
function PublishChecklist({ request }: { request: EventRequestDetail }) {
  const t = useTranslations("pipeline.stations.checklist");
  const tt = useTranslations("pipeline.teams");
  const timeAgo = useTimeAgo();
  const task = (team: PipelineTeam) => request.tasks.find((x) => x.team === team);
  const poster = !!task("design")?.deliverable?.poster_url;
  const online = request.event ? hasOnlineDay(request, request.event) : false;
  const rows: { team: PipelineTeam; label: string; ready: boolean; doneKey: string }[] = [
    { team: "design", label: t("poster"), ready: task("design")?.status === "done" && poster, doneKey: "posterBy" },
    { team: "logistics", label: online ? t("whenWhereLink") : t("whenWhere"), ready: task("logistics")?.status === "done", doneKey: "confirmedBy" },
    { team: "media", label: t("media"), ready: task("media")?.status === "done", doneKey: "mediaBy" },
  ];

  return (
    <Card aria-labelledby="publish-checklist" className="flex flex-col gap-1">
      <SectionHead id="publish-checklist" title={t("title")} as="h3" />
      <ul className="flex flex-col">
        {rows.map((row) => {
          const done = task(row.team);
          return (
            <li key={row.team} className="border-line flex min-h-14 items-center gap-3 border-b px-1 py-2.5">
              {row.ready ? (
                <Check className={cn("size-[18px] shrink-0", INK.green)} strokeWidth={2.25} aria-hidden="true" />
              ) : (
                <StateDot tone="neutral" className="mx-1 size-2.5" />
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[14.5px] font-medium">{row.label}</span>
                <span className="text-ink-2 text-[12.5px]">
                  {row.ready && done?.done_by
                    ? t(row.doneKey, { name: isolate(done.done_by.name), team: tt(row.team), ago: timeAgo(done.done_at) })
                    : t("with", { team: tt(row.team) })}
                </span>
              </span>
              <span className={cn("text-[12.5px] font-bold", row.ready ? INK.green : "text-ink-3")}>{row.ready ? t("ready") : t("waiting")}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/**
 * The days are held while the request is filled in: one line with the clock,
 * above every step, so it never has to be scrolled back up to.
 */
function HoldLine({ request }: { request: EventRequestDetail }) {
  const t = useTranslations("pipeline.request");
  const departmentName = useDepartmentName();
  const behalf = useBehalfOf({ kind: "department", department: request.department });
  return (
    <p
      className={cn(
        "flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-[14px] font-medium",
        behalf ? "bg-surface-2 text-ink-2" : "bg-yellow-soft text-yellow-ink",
      )}
    >
      <Hourglass className="size-4 shrink-0" aria-hidden="true" />
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span>{behalf ? t("holdLineFor", { department: isolate(departmentName(request.department)) }) : t("holdLine")}</span>
        <Countdown
          until={request.hold_expires_at}
          serverNow={request.now}
          format="clock"
          plain
          className={cn("text-[16px] font-bold", behalf ? "text-foreground" : undefined)}
        />
      </span>
    </p>
  );
}

/**
 * A super admin on a request that is not theirs: one line saying whose it is,
 * who it waits on, and that they have been told. Every card below then shows
 * as that party's, with the super admin's controls set apart.
 */
function OversightNote({ request, role }: { request: EventRequestDetail; role: PipelineRole }) {
  const t = useTranslations("roles.oversight");
  const tt = useTranslations("pipeline.teams");
  const departmentName = useDepartmentName();
  const list = useListFormat();
  if (!role.isSuperAdmin || role.ownsDepartment(request.department.id)) return null;
  const turn = whoseTurn(request);
  if (turn?.kind === "teams" && turn.teams.some((team) => role.ownsTeam(team))) return null;
  const department = isolate(departmentName(request.department));

  return (
    <BehalfNote>
      <b className="font-bold">{t("whose", { department })}</b>{" "}
      {turn?.kind === "teams" && turn.teams.length
        ? t("waitsOnTeams", { teams: list(turn.teams.map((team) => tt(team))) })
        : turn?.kind === "department"
          ? t("waitsOnDepartment", { department })
          : t("over")}{" "}
      {turn ? t("canAct") : null}
    </BehalfNote>
  );
}


/** The event's own header, while it is still a request: the same poster, name, line and link it keeps after. */
function RequestHeader({
  request,
  me,
  looking,
  lineRef,
  onStep,
}: {
  request: EventRequestDetail;
  me: PipelineMe;
  looking: RequestStep;
  lineRef: React.Ref<HTMLElement>;
  onStep: (step: RequestStep) => void;
}) {
  const t = useTranslations("pipeline.request");
  const tn = useTranslations("pipeline.notion");
  const notion = request.tasks.find((x) => x.team === "design")?.notion_url;
  const cancel = useCancelRequest(request.id);
  const [confirming, setConfirming] = React.useState(false);
  const [amending, setAmending] = React.useState(false);

  const onCancel = async () => {
    try {
      await cancel.mutateAsync();
      toast.success(t("cancelled"));
      setConfirming(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };

  const { data: event } = useEvent(request.event_id ?? 0, request.stage === "published" && !!request.event_id);
  const { reader } = useReader();
  const [now] = React.useState(() => Date.now());
  const cancelled = request.stage === "cancelled";
  // Once it is out, its event says where it is; a cancelled request stays where it stopped.
  const journey =
    (event ? journeyOfEvent(event, reader, now) : journeyOfRequest(cancelled ? { ...request, stage: "draft" } : request, reader, now)) ??
    journeyOfRequest({ ...request, stage: "ready" }, reader, now)!;
  const own = lineOfRequest(request, reader, now);
  const line: Line = cancelled
    ? own
    : // Once it is out its event knows the rest; the request still knows what a team was asked to redo.
      { ...journey.line, ...Object.fromEntries(REQUEST_STEPS.map((step) => [step, own[step]])) };
  const root = request.stage === "published" && request.event_id ? `/events/${request.event_id}` : null;
  const logistics = request.tasks.find((x) => x.team === "logistics");
  const poster = request.poster_url ?? (request.tasks.find((x) => x.team === "design")?.deliverable?.poster_url as string | undefined);
  const place = (logistics?.status === "done" ? (logistics.deliverable?.venue as string | undefined) : undefined) ?? (logistics?.brief?.venue as string | undefined);

  return (
    <>
      <EventHeader
        journey={{ ...journey, line, image: journey.image ?? poster ?? null }}
        back={{ href: "/events", label: t("back") }}
        looking={looking}
        lineRef={lineRef}
        steps={{
          ...Object.fromEntries(REQUEST_STEPS.map((step) => [step, { href: `/pipeline/requests/${request.id}?step=${step}`, onSelect: () => onStep(step) }])),
          ...(root ? Object.fromEntries(Object.entries(EVENT_PATHS).map(([step, path]) => [step, { href: `${root}${path}` }])) : {}),
        }}
        place={event?.location ?? place}
        link={request.event_id ? { id: request.event_id, open: request.stage === "published" } : null}
        status={cancelled ? <span className="text-red-ink">{t("cancelledShort")}</span> : undefined}
        actions={
          <>
            {request.actions.can_amend ? (
              <Button variant="outline" onClick={() => setAmending(true)}>
                <PencilLine />
                {t("amend")}
              </Button>
            ) : null}
            <span className="contents max-sm:hidden">
              <NotionLink request={request} isSuperAdmin={me.is_super_admin} />
            </span>
            {notion || request.actions.can_cancel ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton label={t("more")} variant="outline" className="sm:hidden">
                    <MoreHorizontal />
                  </IconButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {notion ? (
                    <DropdownMenuItem asChild>
                      <a href={notion} target="_blank" rel="noreferrer">
                        <NotionMark className="size-4" />
                        {tn("open")}
                      </a>
                    </DropdownMenuItem>
                  ) : null}
                  {request.actions.can_cancel ? (
                    <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
                      <Ban />
                      {t("cancel")}
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
            {request.actions.can_cancel ? (
              <Button variant="ghost" className="text-red-ink hover:text-red-ink max-sm:hidden" onClick={() => setConfirming(true)}>
                <Ban />
                {t("cancel")}
              </Button>
            ) : null}
          </>
        }
      />
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("cancelTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t(request.stage === "draft" ? "cancelConfirm" : "cancelConfirmSubmitted")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("keep")}</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={(e) => {
                e.preventDefault();
                onCancel();
              }}
              disabled={cancel.isPending}
            >
              {t("cancel")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {request.actions.can_amend ? (
        <AmendSheet request={request} me={me} open={amending} onOpenChange={setAmending} />
      ) : null}
    </>
  );
}

/** A cancelled request: who dropped it and when. It holds no dates, and can be deleted for good. */
function CancelledCard({ request }: { request: EventRequestDetail }) {
  const t = useTranslations("pipeline.request");
  const router = useRouter();
  const fmt = useFormatters();
  const remove = useDeleteRequest();
  const [confirming, setConfirming] = React.useState(false);

  const onDelete = async () => {
    try {
      await remove.mutateAsync(request.id);
      toast.success(t("deleted"));
      router.push("/events");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };

  return (
    <StateCard tone="gray" aria-labelledby="cancelled-title">
      <h2 id="cancelled-title" className="text-xl leading-snug font-extrabold">
        {t("cancelledTitle")}
      </h2>
      <p className="text-sm font-medium">
        {request.cancelled_by && request.cancelled_at
          ? t("cancelledBy", { name: isolate(request.cancelled_by.name), when: fmt.dateTime(request.cancelled_at) })
          : null}{" "}
        {t("cancelledBody")}
      </p>
      {request.actions.can_delete ? (
        <div>
          <Button size="lg" onClick={() => setConfirming(true)}>
            <Trash2 />
            {t("delete")}
          </Button>
        </div>
      ) : null}
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteConfirm")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("keep")}</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={(e) => {
                e.preventDefault();
                onDelete();
              }}
              disabled={remove.isPending}
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </StateCard>
  );
}

const LOST_DATES = {
  hold_expired: "lostDatesExpired",
  day_banned: "lostDatesBanned",
  overridden: "lostDatesOverridden",
} as const;

/** The dates were lost (the hold ran out, Logistics closed a day, or a super admin took them): pick new ones. */
function Redate({ request, me }: { request: EventRequestDetail; me: PipelineMe }) {
  const t = useTranslations("pipeline.request");
  const tb = useTranslations("pipeline.book");
  const formatDays = useFormatDays();
  const { can } = useAccess();
  const [open, setOpen] = React.useState(false);
  const bookable = React.useCallback(
    (d: Parameters<typeof isBookable>[0]) =>
      isBookable(d, me, {
        overrideLockout: request.actions.can_override_lockout ?? can("pipeline.override_lockout"),
        overrideBookings: request.actions.can_override_bookings ?? can("pipeline.override_bookings"),
        ownRequestId: request.id,
      }),
    [me, request.id, request.actions.can_override_lockout, request.actions.can_override_bookings, can],
  );
  const picker = useDayPicker(me.rules.max_booking_days);
  const redate = useRedate(request.id);
  const behalf = useBehalfOf({ kind: "department", department: request.department });
  const bookOver = useBookOver(me);

  const onSave = async () => {
    const dates = picker.days;
    if (!dates.length) return;
    try {
      await bookOver.guard(dates, request.id, async (bumps) => {
        try {
          await redate.mutateAsync({ dates, bumps });
          toast.success(t("redated"));
          setOpen(false);
        } catch (error) {
          toast.error(error instanceof Error ? error.message : t("failed"));
        }
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };

  return (
    <div id="request-dates" className="flex flex-col gap-3">
      {bookOver.dialog}
      {behalf ? (
        <BehalfFrame
          party={behalf}
          aria-labelledby="lost-dates"
          title={<span id="lost-dates">{t(LOST_DATES[request.undated_reason ?? "hold_expired"])}</span>}
          note={t("lostDatesBodyFor")}
          actions={
            !open ? (
              <div>
                <Button variant="outline" size="lg" onClick={() => setOpen(true)}>
                  <CalendarPlus />
                  {t("redateFor")}
                </Button>
              </div>
            ) : undefined
          }
        />
      ) : (
        <StateCard tone="red" aria-labelledby="lost-dates">
          <h2 id="lost-dates" className="text-xl leading-snug font-extrabold">
            {t(LOST_DATES[request.undated_reason ?? "hold_expired"])}
          </h2>
          <p className="text-sm font-medium">{t("lostDatesBody")}</p>
          {!open ? (
            <div>
              <Button size="lg" onClick={() => setOpen(true)}>
                <CalendarPlus />
                {t("redate")}
              </Button>
            </div>
          ) : null}
        </StateCard>
      )}
      {open ? (
        <section className="bg-card ring-yellow flex flex-col gap-4 rounded-xl p-4 ring-2 sm:p-5">
          <BookingCalendar
            selected={picker.selected}
            flash={picker.flash}
            onDayClick={picker.onDayClick}
            isSelectable={bookable}
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <span className={cn("flex-1 text-sm", picker.days.length ? "tabular text-[17px] font-bold" : "text-ink-2")}>
              {picker.days.length
                ? formatDays(picker.days)
                : tb("hint", { max: me.rules.max_booking_days })}
            </span>
            <div className="flex gap-2 *:flex-1 sm:*:flex-none">
              <Button variant="ghost" size="lg" onClick={() => setOpen(false)}>
                {t("redateCancel")}
              </Button>
              <Button variant="default" size="lg" onClick={onSave} disabled={!picker.days.length || redate.isPending}>
                <CalendarCheck />
                {t("redateSave")}
              </Button>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
