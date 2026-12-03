"use client";

import * as React from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  CalendarDays,
  Clock,
  Gauge,
  ImageOff,
  Loader2,
  MapPin,
  Video,
} from "lucide-react";
import { toast } from "sonner";

import { posterUrl, useEventDates } from "@/components/event-bits";
import { FieldHelp } from "@/components/field-help";
import { Plate, SectionHead } from "@/components/najdi";
import { StatePill } from "@/components/status-badge";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useUpdateRequestEvent } from "@/hooks/use-pipeline";
import {
  EVENT_LEVELS,
  type EventLevel,
  type MeetingUrlVisibility,
} from "@/lib/api-types";
import type {
  EventRequestDetail,
  LogisticsConfirmation,
  RequestEvent,
} from "@/lib/pipeline-types";
import { parseLocalDateTime } from "@/lib/utils";

/**
 * Whether members get a meeting link: an online event, one with a link already,
 * or Logistics' confirmation (or the request it is prefilled from) has an online day.
 */
export function hasOnlineDay(
  request: EventRequestDetail,
  event: RequestEvent,
): boolean {
  if (event.location_type === "online" || event.meeting_url) return true;
  const confirmed = request.tasks.find((x) => x.team === "logistics")
    ?.deliverable as LogisticsConfirmation | null;
  return Object.values(confirmed?.day_modes ?? {}).includes("online");
}

/**
 * The two things only the event has, set on the request's draft event while
 * the pipeline holds it: its level and who sees the meeting link. Everything
 * else on the event follows the stations. Saved on change; a team (or anyone
 * who cannot act for the department) sees them disabled.
 */
export function EventSettings({
  request,
  event,
}: {
  request: EventRequestDetail;
  event: RequestEvent;
}) {
  const t = useTranslations("pipeline.event");
  const tl = useTranslations("eventLevels");
  const tm = useTranslations("meetingUrlItem");
  const save = useUpdateRequestEvent(request.id);
  const canEdit = request.actions.can_edit_event;

  // A reader who can't set them sees the values as text, like the Events page's locked rows.
  // Shown at once; the request comes back with the saved value (or the old one, on failure).
  const [level, setLevel] = React.useState<EventLevel>(event.level);
  const [visibility, setVisibility] = React.useState<MeetingUrlVisibility>(
    event.meeting_url_visibility,
  );
  React.useEffect(() => setLevel(event.level), [event.level]);
  React.useEffect(
    () => setVisibility(event.meeting_url_visibility),
    [event.meeting_url_visibility],
  );

  const update = (
    body: { level?: EventLevel; meeting_url_visibility?: MeetingUrlVisibility },
    undo: () => void,
  ) => {
    save.mutate(body, {
      onError: (error) => {
        undo();
        toast.error(t("saveFailed"), { description: error.message });
      },
    });
  };

  const visibilityOptions = (
    event.takes_registrations
      ? (["accepted", "public", "hidden"] as const)
      : (["public", "hidden"] as const)
  ).map((value) => ({ value, label: tm(`visibility.${value}Title`) }));

  return (
    <section aria-labelledby="event-settings" className="flex flex-col">
      <SectionHead
        id="event-settings"
        title={t("settings")}
        as="h3"
        action={
          canEdit ? (
            <span className="text-ink-3 flex items-center gap-1.5 text-[12.5px] font-medium">
              {save.isPending ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              {save.isPending ? t("saving") : t("autosaves")}
            </span>
          ) : undefined
        }
      />
      {!canEdit ? (
        <p className="text-ink-2 px-1 pt-2.5 text-[13.5px]">{t("readOnly")}</p>
      ) : null}

      <div className="border-rule flex min-h-16 flex-col gap-3 border-b px-1 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Plate tone="neutral" size="sm" icon={Gauge} />
          <span className="ms-1 text-[14.5px] font-bold">{t("level")}</span>
          <FieldHelp label={t("levelHelpLabel")}>{t("levelHelp")}</FieldHelp>
        </div>
        {!canEdit ? (
          <span className="text-sm font-bold">{tl(level)}</span>
        ) : (
          <div className="w-full sm:w-auto sm:min-w-80">
            <SegmentedControl
              label={t("level")}
              value={level}
              disabled={save.isPending}
              onValueChange={(value) => {
                const before = level;
                setLevel(value as EventLevel);
                update({ level: value as EventLevel }, () => setLevel(before));
              }}
              options={EVENT_LEVELS.map((value) => ({
                value,
                label: tl(value),
              }))}
            />
          </div>
        )}
      </div>

      {hasOnlineDay(request, event) ? (
        <div className="border-rule flex min-h-16 flex-col gap-3 border-b px-1 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Plate tone="neutral" size="sm" icon={Video} />
            <div className="ms-1 flex flex-col">
              <span className="text-[14.5px] font-bold">
                {tm("visibilityLabel")}
              </span>
              <span className="text-ink-2 text-[13px]">
                {event.meeting_url ? t("linkFromLogistics") : t("linkNotYet")}
              </span>
            </div>
            <FieldHelp label={tm("visibilityHelpLabel")}>
              {tm("visibilityHelp")}
            </FieldHelp>
          </div>
          {!canEdit ? (
            <span className="text-sm font-bold">
              {tm(`visibility.${visibility}Title`)}
            </span>
          ) : (
            <div className="w-full sm:w-auto sm:min-w-80">
              <SegmentedControl
                label={tm("visibilityLabel")}
                value={visibility}
                disabled={save.isPending}
                onValueChange={(value) => {
                  const before = visibility;
                  setVisibility(value as MeetingUrlVisibility);
                  update(
                    { meeting_url_visibility: value as MeetingUrlVisibility },
                    () => setVisibility(before),
                  );
                }}
                options={visibilityOptions}
              />
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}

/**
 * The event as members will see it on gdg-q.com and in the app: poster, level,
 * name, when, where and the meeting link. Built from the draft event itself,
 * so it changes as the teams hand over and the department sets it up.
 */
export function EventPreview({
  request,
  event,
}: {
  request: EventRequestDetail;
  event: RequestEvent;
}) {
  const t = useTranslations("pipeline.event");
  const tl = useTranslations("eventLevels");
  const tm = useTranslations("meetingUrlItem");
  const dates = useEventDates();
  const url = posterUrl(event);
  const start = parseLocalDateTime(event.start_datetime);
  const end = parseLocalDateTime(event.end_datetime);
  const online = event.location_type === "online";
  const link =
    event.meeting_url_visibility === "hidden"
      ? t("linkHidden")
      : event.meeting_url_visibility === "accepted" && event.takes_registrations
        ? t("linkAccepted")
        : (event.meeting_url ?? t("linkAll"));

  return (
    <section aria-labelledby="event-preview" className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <h3 id="event-preview" className="text-ink-2 text-[13px] font-bold">
          {t("previewTitle")}
        </h3>
        <StatePill
          tone={event.status === "published" ? "green" : "neutral"}
          className="ms-auto"
        >
          {event.status === "published"
            ? t("statusPublished")
            : t("statusDraft")}
        </StatePill>
      </div>

      <article className="bg-card ring-rule overflow-hidden rounded-xl ring-1">
        <div className="bg-sunk relative aspect-[16/9] max-lg:aspect-[16/7]">
          {url ? (
            <Image
              src={url}
              alt=""
              fill
              sizes="(min-width: 1024px) 380px, 100vw"
              className="object-contain"
            />
          ) : (
            <div className="text-ink-3 flex h-full flex-col items-center justify-center gap-1.5 px-6 text-center text-[13px]">
              <ImageOff className="size-5" aria-hidden="true" />
              {t("noPoster")}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2.5 p-4">
          <span className="bg-secondary text-ink-2 inline-flex h-6 items-center self-start rounded-sm px-2 text-[12.5px] font-bold">
            {tl(event.level)}
          </span>
          <h4 className="font-display text-[19px] leading-snug font-semibold text-balance">
            <bdi>{event.name}</bdi>
          </h4>
          <dl className="flex flex-col gap-1.5 text-[14px]">
            <PreviewFact icon={CalendarDays} label={t("factWhen")}>
              {dates.range(start, end)}
            </PreviewFact>
            <PreviewFact icon={Clock} label={t("factTime")}>
              <span className="tabular">
                {dates.time(event.start_datetime)} –{" "}
                {dates.time(event.end_datetime)}
              </span>
            </PreviewFact>
            <PreviewFact icon={online ? Video : MapPin} label={t("factWhere")}>
              {online ? t("online") : <bdi>{event.location}</bdi>}
            </PreviewFact>
            {hasOnlineDay(request, event) ? (
              <PreviewFact icon={Video} label={tm("title")}>
                <span
                  dir={link === event.meeting_url ? "ltr" : undefined}
                  className="break-all"
                >
                  {link}
                </span>
              </PreviewFact>
            ) : null}
          </dl>
        </div>
      </article>

      {event.status === "draft" ? (
        <p className="text-ink-3 text-[12.5px] text-pretty">{t("draftNote")}</p>
      ) : null}
    </section>
  );
}

function PreviewFact({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="text-ink-2 mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <dt className="sr-only">{label}</dt>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  );
}
