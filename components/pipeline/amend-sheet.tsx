"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { addDays, format, parseISO } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Loader2,
  LockOpen,
  PencilLine,
} from "lucide-react";
import { toast } from "sonner";

import { BookingCalendar } from "@/components/pipeline/booking-calendar";
import { MAX_BOOKING_DAYS, useRangePicker } from "@/components/pipeline/book-panel";
import { Choice, ChoiceSelect, Field, FormSection } from "@/components/pipeline/form-kit";
import { useBookOver } from "@/components/pipeline/override-dialog";
import { isBookable, TEAM_ICON, useFormatDateRange } from "@/components/pipeline/shared";
import { useAmendFieldLabel, useFormatDiffValue } from "@/components/pipeline/task-change-diff";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useAmendRequest, useReopenTask } from "@/hooks/use-pipeline";
import { useApi } from "@/lib/api/client";
import { intlLocale } from "@/lib/format";
import {
  AUDIENCES,
  EVENT_TYPES,
  REGISTRATIONS,
  VENUES,
  type AmendRequestInput,
  type Audience,
  type BumpOutcome,
  type CalendarDay,
  type DayMode,
  type EventRequestDetail,
  type EventType,
  type FieldDiff,
  type LogisticsConfirmation,
  type PipelineMe,
  type PipelineTeam,
  type Registration,
  type TeamAction,
} from "@/lib/pipeline-types";
import { cn } from "@/lib/utils";

const ALL_TEAMS: PipelineTeam[] = ["design", "logistics", "media"];
const ACTION_RANK: Record<TeamAction, number> = { none: 0, notify: 1, reopen: 2 };
const MAX_DAY_ROWS = 14;

const higherAction = (a: TeamAction, b: TeamAction): TeamAction => (ACTION_RANK[a] >= ACTION_RANK[b] ? a : b);

const hhmm = (time: string | null | undefined) => (time ? time.slice(0, 5) : "");

function daysBetween(start: string | null, end: string | null): string[] {
  if (!start || !end || end < start) return [];
  const days: string[] = [];
  for (let d = parseISO(start); format(d, "yyyy-MM-dd") <= end && days.length < MAX_DAY_ROWS; d = addDays(d, 1)) {
    days.push(format(d, "yyyy-MM-dd"));
  }
  return days;
}

/** 30-minute time slots from 07:00 to 23:30, plus any existing non-standard time. */
function buildTimeSlots(extras: (string | null | undefined)[]): string[] {
  const slots = new Set<string>();
  for (let h = 7; h <= 23; h++) {
    slots.add(`${String(h).padStart(2, "0")}:00`);
    slots.add(`${String(h).padStart(2, "0")}:30`);
  }
  for (const extra of extras) {
    const clean = hhmm(extra);
    if (clean) slots.add(clean);
  }
  return [...slots].sort();
}

interface AmendDraft {
  title: string;
  description: string;
  event_type: EventType | null;
  presenter_name: string;
  presenter_email: string;
  start_date: string | null;
  end_date: string | null;
  day_modes: Record<string, DayMode>;
  daily_start_time: string;
  daily_end_time: string;
  audience: Audience | null;
  registration: Registration | null;
  department_action_id: number | null;
  member_action_id: number | null;
  venue: string;
  room: string;
  meet_link: string;
}

function initialDraft(request: EventRequestDetail): AmendDraft {
  const logTask = request.tasks.find((t) => t.team === "logistics");
  const conf = (logTask?.deliverable ?? null) as Partial<LogisticsConfirmation> | null;
  const brief = (logTask?.brief ?? null) as { venue?: string | null; room?: string | null } | null;

  const start = conf?.start_date ?? request.start_date;
  const end = conf?.end_date ?? request.end_date;
  const days = daysBetween(start, end);
  const rawModes = conf?.day_modes ?? request.details.day_modes ?? {};
  const fallbackMode: DayMode = (Object.values(rawModes)[0] as DayMode | undefined) ?? "on_site";
  const modes: Record<string, DayMode> = {};
  for (const day of days) {
    modes[day] = (rawModes[day] as DayMode | undefined) ?? fallbackMode;
  }

  const draft: AmendDraft = {
    title: request.details.title ?? request.title ?? "",
    description: conf?.description ?? request.details.description ?? "",
    event_type: conf?.event_type ?? request.details.event_type ?? null,
    presenter_name: request.details.presenter_name ?? "",
    presenter_email: request.details.presenter_email ?? "",
    start_date: start,
    end_date: end,
    day_modes: modes,
    daily_start_time: hhmm(conf?.daily_start_time ?? request.details.daily_start_time),
    daily_end_time: hhmm(conf?.daily_end_time ?? request.details.daily_end_time),
    audience: request.details.audience ?? null,
    registration: request.details.registration ?? null,
    department_action_id: request.details.department_action_id ?? null,
    member_action_id: request.details.member_action_id ?? null,
    venue: conf?.venue ?? brief?.venue ?? "",
    room: conf?.room ?? brief?.room ?? "",
    meet_link: conf?.meet_link ?? "",
  };
  return request.stage === "published" && request.event ? withLiveEvent(draft, request.event, rawModes) : draft;
}

/**
 * A published event may have been edited on the Events page, so the sheet starts from what members
 * see. Mirrors Backend `pipeline_amendment._pull_from_event`, which does the same before amending.
 */
function withLiveEvent(
  draft: AmendDraft,
  event: NonNullable<EventRequestDetail["event"]>,
  rawModes: Record<string, DayMode | string>,
): AmendDraft {
  // Wall-clock Riyadh times, "YYYY-MM-DDTHH:MM:SS".
  const start = event.start_datetime.slice(0, 10);
  const end = event.end_datetime.slice(0, 10);
  const days = daysBetween(start, end);
  const online = event.location_type === "online";
  const modes: Record<string, DayMode> = {};
  for (const day of days) modes[day] = online ? "online" : ((rawModes[day] as DayMode | undefined) ?? "on_site");
  if (!online && !Object.values(modes).includes("on_site")) for (const day of days) modes[day] = "on_site";
  const place = online || !event.location || event.location.trim() === "-" ? [] : event.location.split("·", 2);
  return {
    ...draft,
    title: event.name,
    description: event.description ?? "",
    start_date: start,
    end_date: end,
    day_modes: modes,
    daily_start_time: hhmm(event.start_datetime.slice(11)),
    daily_end_time: hhmm(event.end_datetime.slice(11)),
    venue: place[0]?.trim() ?? "",
    room: place[1]?.trim() ?? "",
    meet_link: event.meeting_url ?? "",
  };
}

/** Mirror Backend `pipeline_amendment.compute_impact` so preview matches server behavior. */
function computeSmartImpact(
  request: EventRequestDetail,
  changedFields: Set<string>,
  actorIsLogistics: boolean,
): Record<PipelineTeam, TeamAction> {
  const result: Record<PipelineTeam, TeamAction> = { design: "none", logistics: "none", media: "none" };
  if (changedFields.size === 0) return result;
  const tasks = new Map(request.tasks.map((t) => [t.team, t]));

  const suggest = (team: PipelineTeam, whenDone: TeamAction, whenOpen: TeamAction) => {
    const task = tasks.get(team);
    if (!task || task.status === "brief") return;
    const action = task.status === "done" ? whenDone : whenOpen;
    result[team] = higherAction(result[team], action);
  };

  if (["start_date", "end_date", "daily_start_time", "daily_end_time"].some((f) => changedFields.has(f))) {
    suggest("design", "reopen", "notify");
    suggest("logistics", actorIsLogistics ? "notify" : "reopen", "notify");
    suggest("media", "reopen", "notify");
  }
  if (changedFields.has("day_modes")) {
    suggest("design", "reopen", "notify");
    suggest("logistics", actorIsLogistics ? "notify" : "reopen", "notify");
    suggest("media", "reopen", "notify");
  }
  if (changedFields.has("venue")) {
    suggest("design", "reopen", "notify");
    suggest("logistics", "notify", "notify");
    suggest("media", "notify", "notify");
  }
  if (changedFields.has("room") && !changedFields.has("venue")) {
    suggest("design", "notify", "notify");
    suggest("logistics", "notify", "notify");
    suggest("media", "notify", "notify");
  }
  if (changedFields.has("meet_link")) {
    suggest("logistics", "notify", "notify");
  }
  if (changedFields.has("title") || changedFields.has("event_type")) {
    suggest("design", "reopen", "notify");
    suggest("logistics", "notify", "notify");
    suggest("media", "reopen", "notify");
  }
  if (changedFields.has("description") || changedFields.has("presenter_name")) {
    suggest("design", "notify", "notify");
    suggest("logistics", "notify", "notify");
    suggest("media", "notify", "notify");
  }
  if (changedFields.has("registration")) {
    suggest("design", "notify", "notify");
    suggest("media", "notify", "notify");
  }
  if (changedFields.has("audience")) {
    suggest("design", "notify", "notify");
    suggest("logistics", "notify", "notify");
  }
  return result;
}

/**
 * Unified amendment sheet (Direction A): edit any allowed fact of a submitted
 * or published request in one atomic move, preview team impact, optionally
 * override which teams reopen, and give one reason.
 */
export function AmendSheet({
  request,
  me,
  open,
  onOpenChange,
}: {
  request: EventRequestDetail;
  me: PipelineMe;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("pipeline.amend");
  const td = useTranslations("pipeline.details");
  const tb = useTranslations("pipeline.briefs");
  const tt = useTranslations("pipeline.teams");
  const locale = useLocale();
  const api = useApi();
  const formatRange = useFormatDateRange();
  const fieldLabel = useAmendFieldLabel();
  const formatValue = useFormatDiffValue();
  const amend = useAmendRequest(request.id);
  const reopenTask = useReopenTask(request.id);
  const bookOver = useBookOver(me);

  const isPublished = request.stage === "published";
  const canEditDetails = Boolean(isPublished ? request.actions.can_edit_published : request.actions.can_edit_submitted);
  const canEditDates = Boolean(isPublished ? request.actions.can_edit_published : request.actions.can_redate);
  const canEditConfirmation = Boolean(
    isPublished ? request.actions.can_edit_published : request.actions.can_edit_confirmation,
  );
  const canReopen = Boolean(request.actions.can_reopen_tasks);
  const canOverrideLockout = Boolean(request.actions.can_override_lockout);
  const canOverrideBookings = Boolean(request.actions.can_override_bookings);

  const baseline = React.useMemo(() => initialDraft(request), [request]);
  const [form, setForm] = React.useState<AmendDraft>(baseline);
  const [reason, setReason] = React.useState("");
  const [calendarOpen, setCalendarOpen] = React.useState(false);
  const [otherVenue, setOtherVenue] = React.useState(() => Boolean(baseline.venue && !VENUES.includes(baseline.venue)));
  const [overrides, setOverrides] = React.useState<Partial<Record<PipelineTeam, TeamAction>>>({});
  const [pickedLockedDay, setPickedLockedDay] = React.useState(false);
  const wasOpen = React.useRef(false);
  const lastId = React.useRef(request.id);

  // Reset draft only when the sheet opens (false -> true) or switches requests, never on background refetch.
  React.useEffect(() => {
    const justOpened = open && !wasOpen.current;
    const idChanged = request.id !== lastId.current;
    wasOpen.current = open;
    lastId.current = request.id;
    if (justOpened || (open && idChanged)) {
      const fresh = initialDraft(request);
      setForm(fresh);
      setReason("");
      setCalendarOpen(false);
      setOtherVenue(Boolean(fresh.venue && !VENUES.includes(fresh.venue)));
      setOverrides({});
      setPickedLockedDay(false);
    }
  }, [open, request]);

  const { data: actions } = useQuery({
    queryKey: ["actions"],
    queryFn: () => api.actions.list(),
    enabled: open && canEditDetails,
  });
  const tiers = (actions?.composite_actions ?? []).filter((pair) => pair.length === 2);

  const isSelectable = React.useCallback(
    (day: CalendarDay) =>
      isBookable(day, me, {
        overrideLockout: canOverrideLockout,
        overrideBookings: canOverrideBookings,
        ownRequestId: request.id,
      }),
    [me, canOverrideLockout, canOverrideBookings, request.id],
  );
  const range = useRangePicker(MAX_BOOKING_DAYS, isSelectable);

  const applyRange = (start: string, end: string) => {
    const newDays = daysBetween(start, end);
    setForm((prev) => {
      const existingValues = Object.values(prev.day_modes);
      const fallback: DayMode = existingValues[0] ?? "on_site";
      const nextModes: Record<string, DayMode> = {};
      for (const d of newDays) {
        nextModes[d] = prev.day_modes[d] ?? fallback;
      }
      return { ...prev, start_date: start, end_date: end, day_modes: nextModes };
    });
  };

  const handleCalendarClick = (day: CalendarDay, daysMap: ReadonlyMap<string, CalendarDay>) => {
    range.onDayClick(day, daysMap);
    // Compute whether any day in the upcoming pick is locked (or the clicked day if starting fresh).
    const nextLocked =
      day.status === "locked" && !range.selected.has(day.date)
        ? true
        : [...range.selected].some((d) => d !== day.date && daysMap.get(d)?.status === "locked");
    setPickedLockedDay(nextLocked);
  };

  // Sync range picker selection into the draft whenever both ends exist.
  React.useEffect(() => {
    if (calendarOpen && range.start && range.end) {
      applyRange(range.start, range.end);
    }
  }, [calendarOpen, range.start, range.end]);

  const days = daysBetween(form.start_date, form.end_date);
  const activeModes = new Set(days.map((d) => form.day_modes[d]).filter(Boolean));
  const hasOnSite = activeModes.has("on_site");
  const hasOnline = activeModes.has("online");

  // Compute live field diffs between baseline and current form.
  const canEditTimes = canEditDetails || canEditConfirmation;
  const diffs = React.useMemo<FieldDiff[]>(() => {
    const out: FieldDiff[] = [];
    const check = (field: string, before: unknown, after: unknown) => {
      if (JSON.stringify(before) !== JSON.stringify(after)) {
        out.push({ field, from: before, to: after });
      }
    };
    if (canEditDetails) {
      check("title", baseline.title.trim(), form.title.trim());
      check("description", baseline.description.trim(), form.description.trim());
      check("event_type", baseline.event_type, form.event_type);
      check("presenter_name", baseline.presenter_name.trim(), form.presenter_name.trim());
      check("presenter_email", baseline.presenter_email.trim(), form.presenter_email.trim());
      check("audience", baseline.audience, form.audience);
      check("registration", baseline.registration, form.registration);
      if (
        baseline.department_action_id !== form.department_action_id ||
        baseline.member_action_id !== form.member_action_id
      ) {
        out.push({
          field: "points_tier",
          from: baseline.department_action_id ? `${baseline.department_action_id}:${baseline.member_action_id}` : null,
          to: form.department_action_id ? `${form.department_action_id}:${form.member_action_id}` : null,
        });
      }
    }
    if (canEditDates) {
      check("start_date", baseline.start_date, form.start_date);
      check("end_date", baseline.end_date, form.end_date);
    }
    if (canEditTimes) {
      check("daily_start_time", baseline.daily_start_time, form.daily_start_time);
      check("daily_end_time", baseline.daily_end_time, form.daily_end_time);
    }
    if (canEditDetails || canEditConfirmation || (canEditDates && (baseline.start_date !== form.start_date || baseline.end_date !== form.end_date))) {
      check("day_modes", baseline.day_modes, form.day_modes);
    }
    if (canEditConfirmation) {
      check("venue", baseline.venue.trim(), form.venue.trim());
      check("room", baseline.room.trim(), form.room.trim());
      check("meet_link", baseline.meet_link.trim(), form.meet_link.trim());
    }
    return out;
  }, [baseline, form, canEditDetails, canEditDates, canEditTimes, canEditConfirmation]);

  const changedFields = React.useMemo(() => new Set(diffs.map((d) => d.field)), [diffs]);
  const actorIsLogistics = me.own_teams.includes("logistics");
  const suggested = React.useMemo(
    () => computeSmartImpact(request, changedFields, actorIsLogistics),
    [request, changedFields, actorIsLogistics],
  );
  const effectiveTeamActions = React.useMemo<Record<PipelineTeam, TeamAction>>(() => {
    const out = { ...suggested };
    if (canReopen) {
      for (const team of ALL_TEAMS) {
        if (overrides[team]) out[team] = overrides[team]!;
      }
    }
    return out;
  }, [suggested, overrides, canReopen]);

  const reachedTeams = React.useMemo(
    () =>
      ALL_TEAMS.filter((team) => {
        const task = request.tasks.find((x) => x.team === team);
        return task && task.status !== "brief";
      }),
    [request.tasks],
  );

  const manualReopens = React.useMemo(
    () =>
      canReopen
        ? reachedTeams.filter((team) => {
            const task = request.tasks.find((x) => x.team === team);
            return task?.status === "done" && overrides[team] === "reopen";
          })
        : [],
    [canReopen, reachedTeams, request.tasks, overrides],
  );

  const timeSlots = React.useMemo(
    () => buildTimeSlots([baseline.daily_start_time, baseline.daily_end_time, form.daily_start_time, form.daily_end_time]),
    [baseline.daily_start_time, baseline.daily_end_time, form.daily_start_time, form.daily_end_time],
  );

  const timeFormatter = React.useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale(locale), {
        hour: "numeric",
        minute: "2-digit",
        timeZone: "UTC",
      }),
    [locale],
  );
  const formatTimeSlot = (slot: string) => {
    const [h, m] = slot.split(":").map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return slot;
    return timeFormatter.format(new Date(Date.UTC(2026, 0, 1, h, m)));
  };

  const dayLabel = React.useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale(locale), {
        weekday: "long",
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }),
    [locale],
  );

  const hasChanges = diffs.length > 0 || manualReopens.length > 0;
  const busy = amend.isPending || reopenTask.isPending;
  const canSubmit = hasChanges && reason.trim().length > 0 && !busy;

  const submitAmend = async (bumps: Record<string, BumpOutcome>) => {
    const trimmedReason = reason.trim();
    if (diffs.length === 0 && manualReopens.length > 0) {
      // Pure reopen of one or more finished teams with no field edits.
      for (const team of manualReopens) {
        await reopenTask.mutateAsync({ team, reason: trimmedReason });
      }
      toast.success(t("reopenedSuccess"));
      onOpenChange(false);
      return;
    }

    const body: AmendRequestInput = { reason: trimmedReason };
    for (const diff of diffs) {
      switch (diff.field) {
        case "title":
          body.title = form.title.trim();
          break;
        case "description":
          body.description = form.description.trim() || null;
          break;
        case "event_type":
          body.event_type = form.event_type;
          break;
        case "presenter_name":
          body.presenter_name = form.presenter_name.trim() || null;
          break;
        case "presenter_email":
          body.presenter_email = form.presenter_email.trim() || null;
          break;
        case "start_date":
          body.start_date = form.start_date;
          break;
        case "end_date":
          body.end_date = form.end_date;
          break;
        case "day_modes":
          body.day_modes = form.day_modes;
          break;
        case "daily_start_time":
          body.daily_start_time = form.daily_start_time || null;
          break;
        case "daily_end_time":
          body.daily_end_time = form.daily_end_time || null;
          break;
        case "audience":
          body.audience = form.audience;
          break;
        case "registration":
          body.registration = form.registration;
          break;
        case "points_tier":
          body.department_action_id = form.department_action_id;
          body.member_action_id = form.member_action_id;
          break;
        case "venue":
          body.venue = form.venue.trim() || null;
          break;
        case "room":
          body.room = form.room.trim() || null;
          break;
        case "meet_link":
          body.meet_link = form.meet_link.trim() || null;
          break;
      }
    }
    if (body.start_date || body.end_date) {
      body.start_date = form.start_date;
      body.end_date = form.end_date;
      body.day_modes = form.day_modes;
      if (Object.keys(bumps).length > 0) body.bumps = bumps;
    }
    if (canReopen && Object.keys(overrides).length > 0) {
      body.team_actions = overrides;
    }

    await amend.mutateAsync(body);
    toast.success(t("savedSuccess"));
    onOpenChange(false);
  };

  const onSave = async () => {
    if (!canSubmit) return;
    const datesChanged = changedFields.has("start_date") || changedFields.has("end_date");
    try {
      if (datesChanged && form.start_date && form.end_date) {
        await bookOver.guard(form.start_date, form.end_date, request.id, async (bumps) => {
          try {
            await submitAmend(bumps);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : t("failed"));
          }
        });
      } else {
        await submitAmend({});
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };

  const Arrow = locale === "ar" ? ArrowLeft : ArrowRight;

  return (
    <>
      {bookOver.dialog}
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side={locale === "ar" ? "left" : "right"}
          closeLabel={t("close")}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="flex flex-col gap-0 overflow-x-hidden p-0 data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-xl data-[side=right]:sm:max-w-xl"
        >
          <SheetHeader className="border-foreground border-b px-5 py-4">
            <SheetTitle className="flex items-center gap-2 pe-8">
              <PencilLine className="size-5 shrink-0" aria-hidden="true" />
              {t("title")}
            </SheetTitle>
            <SheetDescription>{t("subtitle")}</SheetDescription>
          </SheetHeader>

          <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 py-5">
            {isPublished ? (
              <div className="bg-door-green-soft text-door-green-ink flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-[13.5px] font-medium">
                <Globe className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{t("publishedBanner")}</span>
              </div>
            ) : null}

            {/* 1. Event basics */}
            {canEditDetails ? (
              <FormSection title={t("sections.basics")}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={td("title")} className="sm:col-span-2">
                    <Input
                      value={form.title}
                      maxLength={150}
                      onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    />
                  </Field>
                  <Field label={td("eventType")}>
                    <ChoiceSelect
                      value={form.event_type}
                      options={EVENT_TYPES}
                      label={(o) => td(`eventTypes.${o}`)}
                      onChange={(v) => setForm((f) => ({ ...f, event_type: v }))}
                      placeholder={td("choose")}
                    />
                  </Field>
                  <Field label={td("audience")}>
                    <ChoiceSelect
                      value={form.audience}
                      options={AUDIENCES}
                      label={(o) => td(`audiences.${o}`)}
                      onChange={(v) => setForm((f) => ({ ...f, audience: v }))}
                      placeholder={td("choose")}
                    />
                  </Field>
                  <Field label={td("registration")}>
                    <ChoiceSelect
                      value={form.registration}
                      options={REGISTRATIONS}
                      label={(o) => td(`registrations.${o}`)}
                      onChange={(v) => setForm((f) => ({ ...f, registration: v }))}
                      placeholder={td("choose")}
                    />
                  </Field>
                  <Field label={td("presenterName")} optional>
                    <Input
                      value={form.presenter_name}
                      maxLength={100}
                      onChange={(e) => setForm((f) => ({ ...f, presenter_name: e.target.value }))}
                    />
                  </Field>
                  <Field label={td("presenterEmail")} optional>
                    <Input
                      type="email"
                      inputMode="email"
                      dir="ltr"
                      value={form.presenter_email}
                      maxLength={150}
                      onChange={(e) => setForm((f) => ({ ...f, presenter_email: e.target.value }))}
                    />
                  </Field>
                  {tiers.length > 0 ? (
                    <Field label={td("pointsTier")} className="sm:col-span-2">
                      <ChoiceSelect
                        value={
                          form.department_action_id && form.member_action_id
                            ? `${form.department_action_id}:${form.member_action_id}`
                            : null
                        }
                        options={tiers.map(([dept, member]) => `${dept.id}:${member.id}`)}
                        label={(value) => {
                          const [dept, member] = tiers.find(([d, m]) => `${d.id}:${m.id}` === value) ?? [];
                          if (!dept || !member) return value;
                          const name = locale === "ar" ? dept.ar_action_name || dept.action_name : dept.action_name;
                          return td("pointsTierOption", { name, points: member.points });
                        }}
                        onChange={(value) => {
                          const [departmentActionId, memberActionId] = value.split(":").map(Number);
                          setForm((f) => ({
                            ...f,
                            department_action_id: departmentActionId,
                            member_action_id: memberActionId,
                          }));
                        }}
                        placeholder={td("choose")}
                      />
                    </Field>
                  ) : null}
                  <Field label={td("description")} className="sm:col-span-2">
                    <Textarea
                      rows={3}
                      value={form.description}
                      onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    />
                  </Field>
                </div>
              </FormSection>
            ) : null}

            {/* 2. Dates, times & per-day mode */}
            {canEditDates || canEditDetails || canEditConfirmation ? (
              <FormSection title={t("sections.schedule")}>
                {canEditDates ? (
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-ink-2 text-[13px] font-medium">{t("datesLabel")}</span>
                        <span className="tabular text-[15px] font-bold">
                          {form.start_date ? formatRange(form.start_date, form.end_date) : t("emptyValue")}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          range.reset();
                          setCalendarOpen((v) => !v);
                        }}
                      >
                        <CalendarDays />
                        {calendarOpen ? t("hideCalendar") : t("pickDates")}
                        {calendarOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                      </Button>
                    </div>

                    {pickedLockedDay ? (
                      <p className="bg-sunk text-ink-2 flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium">
                        <LockOpen className="size-4 shrink-0" aria-hidden="true" />
                        {t("lockoutOverrideNote")}
                      </p>
                    ) : null}

                    {calendarOpen ? (
                      <div className="bg-background ring-rule rounded-xl p-3 ring-1">
                        <BookingCalendar
                          selected={range.selected}
                          range={{ start: range.start, end: range.end }}
                          flash={range.flash}
                          onDayClick={handleCalendarClick}
                          isSelectable={isSelectable}
                          showNotes={false}
                        />
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {canEditTimes ? (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={td("startTime")}>
                      <ChoiceSelect
                        value={form.daily_start_time || null}
                        options={timeSlots}
                        label={formatTimeSlot}
                        onChange={(v) => setForm((f) => ({ ...f, daily_start_time: v }))}
                        placeholder={td("choose")}
                      />
                    </Field>
                    <Field label={td("endTime")}>
                      <ChoiceSelect
                        value={form.daily_end_time || null}
                        options={timeSlots}
                        label={formatTimeSlot}
                        onChange={(v) => setForm((f) => ({ ...f, daily_end_time: v }))}
                        placeholder={td("choose")}
                      />
                    </Field>
                  </div>
                ) : null}

                {days.length > 0 && (canEditTimes || (canEditDates && (baseline.start_date !== form.start_date || baseline.end_date !== form.end_date))) ? (
                  <Field label={td("dayModes")}>
                    <ul className="border-rule divide-rule flex flex-col divide-y rounded-lg border">
                      {days.map((day) => {
                        const label = dayLabel.format(new Date(`${day}T00:00:00Z`));
                        return (
                          <li
                            key={day}
                            className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <span className="tabular text-sm font-bold">{label}</span>
                            <div className="sm:w-64">
                              <Choice<DayMode>
                                ariaLabel={label}
                                value={form.day_modes[day]}
                                options={["on_site", "online"]}
                                label={(o) => td(`modes.${o}`)}
                                onChange={(v) =>
                                  setForm((f) => ({ ...f, day_modes: { ...f.day_modes, [day]: v } }))
                                }
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </Field>
                ) : null}
              </FormSection>
            ) : null}

            {/* 3. Place & Meet link */}
            {canEditConfirmation ? (
              <FormSection title={t("sections.where")}>
                {hasOnSite ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={tb("logistics.venue")}>
                      <ChoiceSelect
                        value={otherVenue ? "__other" : form.venue || null}
                        options={[...VENUES, "__other"]}
                        label={(o) => (o === "__other" ? tb("other") : o)}
                        onChange={(v) => {
                          setOtherVenue(v === "__other");
                          setForm((f) => ({ ...f, venue: v === "__other" ? "" : v }));
                        }}
                        placeholder={tb("choose")}
                      />
                      {otherVenue ? (
                        <Input
                          value={form.venue}
                          placeholder={tb("otherPlaceholder")}
                          onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))}
                        />
                      ) : null}
                    </Field>
                    <Field label={tb("logistics.room")} optional>
                      <Input
                        value={form.room}
                        maxLength={100}
                        onChange={(e) => setForm((f) => ({ ...f, room: e.target.value }))}
                      />
                    </Field>
                  </div>
                ) : null}

                {hasOnline ? (
                  <Field label={t("meetLink")} optional>
                    <Input
                      type="url"
                      inputMode="url"
                      dir="ltr"
                      value={form.meet_link}
                      placeholder="https://meet.google.com/…"
                      onChange={(e) => setForm((f) => ({ ...f, meet_link: e.target.value }))}
                    />
                  </Field>
                ) : null}
              </FormSection>
            ) : null}

            {/* 4. Live diff & Team impact */}
            {diffs.length > 0 || (canReopen && reachedTeams.length > 0) ? (
              <FormSection title={t("sections.impact")} description={t("impactHint")}>
                {diffs.length > 0 ? (
                  <ul className="border-rule divide-rule flex flex-col divide-y rounded-lg border">
                    {diffs.map((diff) => (
                      <li
                        key={diff.field}
                        className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-3 py-2 text-[13px]"
                      >
                        <span className="text-ink-2 font-medium">{fieldLabel(diff.field)}</span>
                        <span className="tabular flex flex-wrap items-center gap-1.5 font-semibold">
                          <span className="text-ink-2 line-through decoration-current/45">
                            <bdi>{formatValue(diff.field, diff.from)}</bdi>
                          </span>
                          <Arrow className="text-ink-3 size-3.5 shrink-0" aria-hidden="true" />
                          <span className="text-foreground">
                            <bdi>{formatValue(diff.field, diff.to)}</bdi>
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {reachedTeams.length > 0 ? (
                  <ul className="flex flex-col gap-2.5">
                    {reachedTeams.map((team) => {
                      const task = request.tasks.find((x) => x.team === team)!;
                      const Icon = TEAM_ICON[team];
                      const currentAction = effectiveTeamActions[team];
                      const options: { value: TeamAction; label: string }[] = [
                        ...(task.status === "done"
                          ? [{ value: "reopen" as const, label: t("actions.reopen") }]
                          : []),
                        { value: "notify", label: t("actions.notify") },
                        { value: "none", label: t("actions.none") },
                      ];
                      return (
                        <li
                          key={team}
                          className="bg-sunk ring-rule flex flex-col gap-2.5 rounded-lg p-3 ring-1 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-2.5">
                            <Icon className="text-ink-2 size-4 shrink-0" aria-hidden="true" />
                            <div className="flex flex-col">
                              <span className="text-sm font-bold">{tt(team)}</span>
                              <span className="text-ink-2 text-[12px]">
                                {task.status === "done" ? t("teamDone") : t("teamWorking")}
                              </span>
                            </div>
                          </div>
                          {canReopen ? (
                            <div className="sm:w-64">
                              <SegmentedControl
                                label={tt(team)}
                                value={currentAction}
                                onValueChange={(v) =>
                                  setOverrides((prev) => ({ ...prev, [team]: v as TeamAction }))
                                }
                                options={options}
                              />
                            </div>
                          ) : (
                            <span
                              className={cn(
                                "w-fit rounded-sm px-2.5 py-1 text-[12.5px] font-bold",
                                currentAction === "reopen"
                                  ? "bg-door-ochre-soft text-door-ochre-ink"
                                  : "bg-card text-ink-2 ring-rule ring-1",
                              )}
                            >
                              {t(`actions.${currentAction}`)}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </FormSection>
            ) : null}

            {/* 5. Reason */}
            <FormSection title={t("sections.reason")}>
              <Field label={t("reasonField")} hint={t("reasonHint")}>
                <Textarea
                  rows={3}
                  maxLength={1000}
                  value={reason}
                  placeholder={t("reasonPlaceholder")}
                  onChange={(e) => setReason(e.target.value)}
                />
              </Field>
            </FormSection>
          </div>

          <SheetFooter className="border-foreground bg-card flex-row items-center justify-end gap-2 border-t px-5 py-3.5">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
              {t("cancel")}
            </Button>
            <Button type="button" variant="ochre" onClick={onSave} disabled={!canSubmit}>
              {busy ? <Loader2 className="animate-spin" /> : <Check />}
              {t("save")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}
