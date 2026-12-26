"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { CalendarCheck, CircleCheck, ExternalLink, Info } from "lucide-react";
import { toast } from "sonner";

import { StateCard, CardPanel, Fact, StateDot, SectionHead } from "@/components/gdg";
import { DraftSaveStatus, useAutosavedDraft, useDraftSave } from "@/components/pipeline/draft-autosave";
import { Choice, ChoiceSelect, Field, FormSection, MissingProvider, focusField } from "@/components/pipeline/form-kit";
import { MeetMark } from "@/components/pipeline/meet-mark";
import { BehalfFrame, useBehalfOf } from "@/components/pipeline/roles";
import { isBookable, useFormatDays, useFormatTimeRange } from "@/components/pipeline/shared";
import { DatesField, modesFor } from "@/components/pipeline/dates-field";
import { FieldChangedTag, TaskChangeDiff } from "@/components/pipeline/task-change-diff";
import { Button } from "@/components/ui/button";
import { TimeSelect } from "@/components/ui/time-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { useAccess } from "@/hooks/use-access";
import { pipelineKeys, useCompleteTask, useGenerateMeet, useSaveDeliverable } from "@/hooks/use-pipeline";
import {
  EVENT_TYPES,
  VENUES,
  type ConfirmedField,
  type CalendarDay,
  type DayMode,
  type EventRequestDetail,
  type LogisticsConfirmation as Confirmation,
  type PipelineMe,
} from "@/lib/pipeline-types";
import { intlLocale, isolate } from "@/lib/format";
import { isOfficialAllOnlineConflict } from "@/lib/official-event";
import { Spinner } from "@/components/ui/spinner";

const hhmm = (time: string | null | undefined) => time?.slice(0, 5) ?? "";

/**
 * Logistics' deliverable: the event as it was actually booked.
 *
 * The request holds what the department asked for; the university may give
 * another day, time or room. Logistics gets this form prefilled from the
 * request and its brief, changes what differs, and confirms. Publish reads the
 * confirmed version, so nothing is typed twice. Confirming other dates moves
 * the request on the calendar and emails the requesting department. Anything
 * confirmed differently from what was asked needs a reason, which goes in
 * that email too; for an online day, a Meet link can be made on the club's
 * calendar instead of pasted.
 */
export function LogisticsConfirmation({ request, me }: { request: EventRequestDetail; me: PipelineMe }) {
  const task = request.tasks.find((t) => t.team === "logistics");
  if (!task || task.status === "brief" || !task.deliverable) return null;
  if (request.actions.complete.includes("logistics")) return <ConfirmationForm request={request} me={me} />;
  if (task.status === "done") return <ConfirmationSummary request={request} />;
  return null;
}

function ConfirmationForm({ request, me }: { request: EventRequestDetail; me: PipelineMe }) {
  const t = useTranslations("pipeline.confirm");
  const td = useTranslations("pipeline.details");
  const tb = useTranslations("pipeline.briefs");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const formatDays = useFormatDays();
  const task = request.tasks.find((x) => x.team === "logistics")!;
  const save = useSaveDeliverable(request.id, "logistics");
  const complete = useCompleteTask(request.id);
  const generateMeet = useGenerateMeet(request.id);
  const behalf = useBehalfOf({ kind: "team", team: "logistics" });
  const { flushAll, state } = useDraftSave();
  // Missing fields turn red only after someone tries to confirm.
  const [shown, setShown] = React.useState(false);

  const draft = useAutosavedDraft<Confirmation>({
    key: "confirm",
    server: task.deliverable as unknown as Confirmation,
    enabled: true,
    save: (value) => {
      return save.mutateAsync({
        ...value,
        venue: value.venue || null,
        room: value.room || null,
        meet_link: value.meet_link?.trim() || null,
        description: value.description || null,
        change_reason: value.change_reason?.trim() || null,
      });
    },
  });
  const form = draft.value;
  const set = <K extends keyof Confirmation>(key: K, value: Confirmation[K]) =>
    draft.update((d) => ({ ...d, [key]: value }));

  const days = form.dates ?? [];
  const modes = new Set(days.map((day) => form.day_modes?.[day]).filter(Boolean));
  const officialAllOnline = isOfficialAllOnlineConflict(request.details.is_official, form.day_modes, days);
  const venueIsListed = !form.venue || VENUES.includes(form.venue);
  const [otherVenue, setOtherVenue] = React.useState(!venueIsListed);
  const dayLabel = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
  const datesMoved = !!request.dates && days.length > 0 && days.join() !== request.dates.join();
  const { can } = useAccess();
  const isSelectable = (day: CalendarDay) =>
    isBookable(day, me, {
      overrideLockout: request.actions.can_override_lockout ?? can("pipeline.override_lockout"),
      overrideBookings: false,
      ownRequestId: request.id,
    });
  const formatTimes = useFormatTimeRange();
  const requestedTime = formatTimes(request.details.daily_start_time, request.details.daily_end_time);
  const timeChanged =
    hhmm(form.daily_start_time) !== hhmm(request.details.daily_start_time) ||
    hhmm(form.daily_end_time) !== hhmm(request.details.daily_end_time);
  const busy = state === "saving" || complete.isPending || generateMeet.isPending;
  // What differs from the request: the backend's list from the last save, plus what is typed and not saved yet.
  const changed = new Set<ConfirmedField>(task.confirmation_changes as ConfirmedField[]);
  // The backend names the first and last day beside the days themselves; here they are one thing.
  changed.delete("start_date");
  changed.delete("end_date");
  if (datesMoved) changed.add("dates");
  else changed.delete("dates");
  if (request.details.daily_start_time && form.daily_start_time && hhmm(form.daily_start_time) !== hhmm(request.details.daily_start_time)) changed.add("daily_start_time");
  if (request.details.daily_end_time && form.daily_end_time && hhmm(form.daily_end_time) !== hhmm(request.details.daily_end_time)) changed.add("daily_end_time");
  const canGenerate =
    days.length > 0 && !!form.daily_start_time && !!form.daily_end_time && !busy;

  const onGenerateMeet = async () => {
    // The link is made from the saved dates and times, so they go up first.
    if (!(await flushAll())) return;
    try {
      await generateMeet.mutateAsync();
      toast.success(t("meetGenerated"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("meetGenerateFailed"));
    }
  };

  const onConfirm = async () => {
    if (!(await flushAll())) return;
    // The saves just refreshed the request; this render's copy may be older.
    const fresh = queryClient.getQueryData<EventRequestDetail>(pipelineKeys.request(request.id)) ?? request;
    const missing = fresh.tasks.find((x) => x.team === "logistics")?.deliverable_missing ?? [];
    if (missing.length) {
      setShown(true);
      focusField(missing[0]);
      toast.error(t("incomplete", { count: missing.length }));
      return;
    }
    try {
      await complete.mutateAsync("logistics");
      toast.success(t("confirmed"));
    } catch (error) {
      setShown(true);
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };

  const isReopened = Boolean(task.reopened_at);
  const lastChange = task.last_change ?? null;

  return (
    <MissingProvider missing={task.deliverable_missing} shown={shown}>
      <section aria-labelledby="confirm-title" className="flex flex-col gap-3">
        {/* The card says whose turn it is; the form sits on the page under it. A super
            admin not on Logistics sees Logistics' turn instead, and confirms for them. */}
        {behalf ? (
          <BehalfFrame
            party={behalf}
            title={<span id="confirm-title">{isReopened ? t("reopenedTitleFor") : t("titleFor")}</span>}
            note={isReopened ? t("reopenedHint") : t("hintFor")}
          >
            {lastChange ? <TaskChangeDiff change={lastChange} /> : null}
          </BehalfFrame>
        ) : (
          <StateCard tone="yellow" innerClassName="gap-2.5">
            <h2 id="confirm-title" className="text-xl leading-snug font-extrabold">
              {isReopened ? t("reopenedTitle") : t("title")}
            </h2>
            <p className="text-sm font-medium">{isReopened ? t("reopenedHint") : t("hint")}</p>
            {lastChange ? (
              <CardPanel>
                <TaskChangeDiff change={lastChange} />
              </CardPanel>
            ) : null}
          </StateCard>
        )}

        <Card as="div" className="flex flex-col gap-6 p-4 sm:p-6">
          <FormSection title={t("sections.when")}>
            <Field label={t("summary.dates")} name="confirm.start_date">
              {/* Only the first or only the last day moving is said on its own. */}
              {["dates", "start_date", "end_date"].map((field) => (
                <FieldChangedTag key={field} change={lastChange} field={field} />
              ))}
              <DatesField
                value={days}
                onChange={(dates) =>
                  draft.update((d) => ({
                    ...d,
                    dates,
                    start_date: dates[0],
                    end_date: dates[dates.length - 1],
                    day_modes: modesFor<DayMode>(dates, d.day_modes, "on_site"),
                  }))
                }
                maxDays={me.rules.max_booking_days}
                isSelectable={isSelectable}
              />
            </Field>
            {datesMoved ? (
              <p className="bg-yellow-soft text-yellow-ink flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm font-medium">
                <Info className="mt-0.5 size-4 shrink-0" />
                <span className="tabular">{t("datesMoved", { requested: formatDays(request.dates) })}</span>
              </p>
            ) : null}
            <Field label={td("dayModes")} name="confirm.day_modes">
              <FieldChangedTag change={lastChange} field="day_modes" />
              {days.length ? (
                <ul className="flex flex-col">
                  {days.map((day) => {
                    const label = dayLabel.format(new Date(`${day}T00:00:00Z`));
                    return (
                      <li
                        key={day}
                        className="border-line flex flex-col gap-2 border-b py-2.5 last:border-b-0 sm:flex-row sm:items-center sm:gap-4"
                      >
                        <span className="tabular text-sm font-bold sm:w-44">{label}</span>
                        <div className="sm:w-72">
                          <Choice<DayMode>
                            ariaLabel={label}
                            value={form.day_modes?.[day]}
                            options={["on_site", "online"]}
                            label={(o) => td(`modes.${o}`)}
                            onChange={(v) => set("day_modes", { ...(form.day_modes ?? {}), [day]: v })}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-ink-2 text-sm">{t("pickDates")}</p>
              )}
              {officialAllOnline ? (
                <p role="alert" className="bg-red-soft text-red-ink mt-2 flex items-start gap-2 rounded-lg px-3 py-2 text-sm font-medium">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{td("officialNeedsOnSiteDay")}</span>
                </p>
              ) : null}
            </Field>
            <div className="grid grid-cols-2 gap-4 md:max-w-md">
              <Field label={td("startTime")} name="confirm.daily_start_time">
                <FieldChangedTag change={lastChange} field="daily_start_time" />
                <TimeSelect label={td("startTime")} value={hhmm(form.daily_start_time)} onChange={(time) => set("daily_start_time", time)} />
              </Field>
              <Field label={td("endTime")} name="confirm.daily_end_time">
                <FieldChangedTag change={lastChange} field="daily_end_time" />
                <TimeSelect label={td("endTime")} value={hhmm(form.daily_end_time)} onChange={(time) => set("daily_end_time", time)} />
              </Field>
            </div>
            {timeChanged && request.details.daily_start_time ? (
              <p className="text-ink-2 tabular text-[13px]">{t("requestedTime", { time: isolate(requestedTime) })}</p>
            ) : null}
          </FormSection>

          <FormSection title={t("sections.where")}>
            {modes.has("on_site") ? (
              <div className="grid gap-4 md:grid-cols-2">
                <Field label={tb("logistics.venue")} name="confirm.venue">
                  <FieldChangedTag change={lastChange} field="venue" />
                  <ChoiceSelect
                    value={otherVenue ? "__other" : (form.venue ?? null)}
                    options={[...VENUES, "__other"]}
                    label={(o) => (o === "__other" ? tb("other") : o)}
                    onChange={(v) => {
                      setOtherVenue(v === "__other");
                      set("venue", v === "__other" ? "" : v);
                    }}
                    placeholder={tb("choose")}
                  />
                  {otherVenue ? (
                    <Input value={form.venue ?? ""} placeholder={tb("otherPlaceholder")} onChange={(e) => set("venue", e.target.value)} />
                  ) : null}
                </Field>
                <Field label={tb("logistics.room")} optional>
                  <FieldChangedTag change={lastChange} field="room" />
                  <Input value={form.room ?? ""} maxLength={100} onChange={(e) => set("room", e.target.value)} />
                </Field>
              </div>
            ) : null}
            {modes.has("online") ? (
              <Field label={t("meetLink")} name="confirm.meet_link" className="md:max-w-xl">
                <FieldChangedTag change={lastChange} field="meet_link" />
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                  <Input
                    type="url"
                    inputMode="url"
                    dir="ltr"
                    value={form.meet_link ?? ""}
                    placeholder="https://meet.google.com/…"
                    onChange={(e) => set("meet_link", e.target.value)}
                    className="sm:flex-1"
                  />
                  {request.actions.can_generate_meet ? (
                    // Google's own white button with Meet's mark, like Notion's at the head of the request.
                    <button
                      type="button"
                      onClick={onGenerateMeet}
                      disabled={!canGenerate}
                      className="focus-visible:outline-ring inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-white ps-3 pe-3.5 text-[14px] font-bold text-black shadow-[0_0_0_1px_rgb(0_0_0/0.14),0_1px_2px_rgb(0_0_0/0.08)] transition-[box-shadow,transform,opacity] enabled:hover:shadow-[0_0_0_1px_rgb(0_0_0/0.22),var(--shadow-lift)] enabled:active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      {generateMeet.isPending ? <Spinner className="size-[18px] text-black/55" /> : <MeetMark />}
                      {form.meet_event_id ? t("regenerateMeet") : t("generateMeet")}
                    </button>
                  ) : null}
                </div>
                {request.actions.can_generate_meet && (form.meet_event_id || !canGenerate) && !busy ? (
                  <p className="text-ink-2 text-[13px]">
                    {form.meet_event_id ? (
                      <span className="text-green-ink inline-flex items-center gap-1 font-medium">
                        <CalendarCheck className="size-3.5" />
                        {t("meetOnCalendar")}
                      </span>
                    ) : (
                      t("generateMeetNeeds")
                    )}
                  </p>
                ) : null}
              </Field>
            ) : null}
            {!modes.size ? <p className="text-ink-2 text-sm">{t("pickModes")}</p> : null}
          </FormSection>

          <FormSection title={t("sections.what")}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={td("eventType")} name="confirm.event_type">
                <ChoiceSelect
                  value={form.event_type}
                  options={EVENT_TYPES}
                  label={(o) => td(`eventTypes.${o}`)}
                  onChange={(v) => set("event_type", v)}
                  placeholder={td("choose")}
                />
              </Field>
              <Field label={td("description")} name="confirm.description" className="md:col-span-2">
                <Textarea rows={4} value={form.description ?? ""} onChange={(e) => set("description", e.target.value)} />
              </Field>
            </div>
          </FormSection>

          {changed.size ? (
            <FormSection title={t("reasonTitle")}>
              <p className="bg-yellow-soft text-yellow-ink flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm font-medium">
                <Info className="mt-0.5 size-4 shrink-0" />
                <span>
                  {t("reasonHint")}{" "}
                  <span className="font-bold">{t("changed", { fields: [...changed].map((f) => t(`fields.${f}`)).join(locale === "ar" ? "، " : ", ") })}</span>
                </span>
              </p>
              <Field label={t("reason")} name="confirm.change_reason" className="md:max-w-xl">
                <Textarea
                  rows={3}
                  maxLength={1000}
                  value={form.change_reason ?? ""}
                  placeholder={t("reasonPlaceholder")}
                  onChange={(e) => set("change_reason", e.target.value)}
                />
              </Field>
            </FormSection>
          ) : null}

          {/* Sticks to the bottom of the screen (above the phone's bottom bar)
              while the form is in view, so Confirm is always one tap away. */}
          <div data-action-bar="" className="bg-card border-line sticky bottom-0 z-20 -mx-4 -mb-4 flex items-center gap-3 border-t px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 md:max-lg:bottom-24 md:rounded-b-xl">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              {behalf ? <span className="text-red-ink text-[12.5px] font-bold">{t("asSuperAdmin")}</span> : null}
              <DraftSaveStatus />
            </div>
            <Button variant="default" size="lg" onClick={onConfirm} disabled={busy || officialAllOnline}>
              <CircleCheck />
              {behalf ? t("buttonFor") : t("button")}
            </Button>
          </div>
        </Card>
      </section>
    </MissingProvider>
  );
}

/** What Logistics confirmed, for everyone who can see the request. */
function ConfirmationSummary({ request }: { request: EventRequestDetail }) {
  const t = useTranslations("pipeline.confirm");
  const td = useTranslations("pipeline.details");
  const formatDays = useFormatDays();
  const formatTimes = useFormatTimeRange();
  const task = request.tasks.find((x) => x.team === "logistics")!;
  const confirmed = task.deliverable as unknown as Confirmation;
  const modes = new Set(Object.values(confirmed.day_modes ?? {}));
  const place = [confirmed.venue, confirmed.room].filter(Boolean).join(" · ");

  const rows: [string, React.ReactNode][] = [
    [t("summary.dates"), <span key="dates" className="tabular">{formatDays(confirmed.dates)}</span>],
    [t("summary.time"), <span key="time" className="tabular">{formatTimes(confirmed.daily_start_time, confirmed.daily_end_time)}</span>],
    [t("summary.mode"), [...modes].map((m) => td(`modes.${m}`)).join(" + ") || "-"],
  ];
  if (modes.has("on_site")) rows.push([t("summary.place"), place ? <bdi key="place">{place}</bdi> : "-"]);
  if (modes.has("online") && confirmed.meet_link) {
    rows.push([
      t("summary.meet"),
      <a
        key="meet"
        href={confirmed.meet_link}
        target="_blank"
        rel="noreferrer"
        dir="ltr"
        className="inline-flex min-h-6 items-center gap-1 break-all underline underline-offset-2"
      >
        {confirmed.meet_link}
        <ExternalLink className="size-3.5 shrink-0" />
      </a>,
    ]);
  }
  rows.push([t("summary.type"), confirmed.event_type ? td(`eventTypes.${confirmed.event_type}`) : "-"]);
  if (confirmed.change_reason) {
    rows.push([
      t("summary.reason"),
      <span key="reason" className="whitespace-pre-wrap" dir="auto">
        {confirmed.change_reason}
      </span>,
    ]);
  }

  return (
    <section aria-labelledby="confirmed-title" className="flex flex-col gap-3">
      <SectionHead
        id="confirmed-title"
        title={
          <>
            <StateDot tone="green" />
            {t("summary.title")}
          </>
        }
        action={task.done_by ? <span className="text-ink-2 font-medium">{t("summary.by", { name: isolate(task.done_by.name) })}</span> : null}
      />
      {task.last_change ? <TaskChangeDiff change={task.last_change} quiet /> : null}
      <dl className="grid grid-cols-[max-content_1fr]">
        {rows.map(([label, value]) => (
          <Fact key={label} term={label}>
            {value}
          </Fact>
        ))}
      </dl>
      {confirmed.description ? (
        <p className="bg-surface-2 mt-2 rounded-lg px-4 py-3 text-sm whitespace-pre-wrap" dir="auto">
          {confirmed.description}
        </p>
      ) : null}
    </section>
  );
}
