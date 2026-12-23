"use client";

import * as React from "react";
import { parseLocalDateTime, isOvernightEvent, getEventDayCount, getEffectiveEndDate } from "@/lib/utils";
import { EventHistory } from "@/components/events/event-history";
import { NextStepCard } from "@/components/events/next-step-card";
import { EventRecommendationsSection } from "@/components/events/event-recommendations-section";
import { InPipelineNotice } from "@/components/publish-item";
import { useEventContext } from "@/contexts/event-context";
import { useEventAttendance, useEventDetails } from "@/hooks/use-event";
import { ArrowRight, MapPin, Globe, Calendar, Clock, Trophy, Users, UserCheck, UserRound, SignalLow, SignalMedium, SignalHigh, ClipboardList, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { SectionHead } from "@/components/gdg";
import { RegistrationBadge } from "@/components/status-badge";
import { resolveEventPhase } from "@/lib/event-lifecycle";
import { isolate, useFormatters } from "@/lib/format";
import type { EventLevel } from "@/lib/api-types";

/** One labelled fact in the summary list: icon chip, muted label, value. */
const LEVEL_ICON: Record<EventLevel, LucideIcon> = {
  beginner: SignalLow,
  intermediate: SignalMedium,
  advanced: SignalHigh,
};

function Fact({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-line flex items-start gap-3 border-b py-3 last:border-b-0">
      <Icon className="text-ink-2 mt-0.5 size-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <div className="flex min-w-0 flex-1 gap-3 sm:gap-4">
        <dt className="text-ink-2 shrink-0 w-24 text-[14px] leading-6 sm:w-36">{label}</dt>
        <dd className="text-foreground text-[15px] leading-6 font-medium break-words">{children}</dd>
      </div>
    </div>
  );
}

export default function EventInfoPage() {
  const t = useTranslations("eventInfo");
  const fmt = useFormatters();
  const tl = useTranslations("eventLevels");
  const { event } = useEventContext();

  const { data: attendanceData } = useEventAttendance(
    event?.id ?? 0,
    "all",
    !!event,
    "count"
  );
  // Who is responsible lives on /details (staff-only), not on the public event row.
  const { data: details } = useEventDetails(event?.id ?? 0, !!event);

  if (!event) {
    return null;
  }

  const LocationIcon = event.location_type === "online" ? Globe : MapPin;

  const formatDate = (dateString: string) => {
    const date = parseLocalDateTime(dateString);
    return fmt.custom(date, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  };

  const formatTime = (dateString: string) => {
    const date = parseLocalDateTime(dateString);
    return fmt.custom(date, { hour: "2-digit", minute: "2-digit" });
  };

  const startDate = formatDate(event.start_datetime);
  const dailyStartTime = formatTime(event.start_datetime);
  const dailyEndTime = formatTime(event.end_datetime);

  const start = parseLocalDateTime(event.start_datetime);
  const end = parseLocalDateTime(event.end_datetime);

  const isSameDay = start.toDateString() === end.toDateString();
  const overnight = isOvernightEvent(start, end);
  const diffDays = getEventDayCount(start, end);
  const effectiveEnd = getEffectiveEndDate(start, end);
  const endDate = formatDate(effectiveEnd.toISOString());
  const singleDay = isSameDay || overnight;

  const getLocationTypeLabel = () => {
    switch (event.location_type) {
      case "online":
        return t("onlineEvent");
      case "on-site":
        return t("onsiteEvent");
      default:
        return event.location_type;
    }
  };

  const phase = resolveEventPhase(event);
  const showAttendance = event.status === "published" && (phase === "live" || phase === "ended");

  // A draft the events pipeline holds is set up from its request.
  const held = event.status === "draft" ? (event.in_pipeline_request_id ?? null) : null;

  return (
    <>
      {held ? <InPipelineNotice requestId={held} /> : null}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] lg:gap-[18px]">
        {/* First on a phone, beside the details on a wide screen. */}
        {held ? null : <NextStepCard event={event} className="lg:col-start-2" />}
        <div className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:gap-[18px]">
          <section aria-labelledby="event-details" className="panel flex flex-col gap-2">
            <SectionHead id="event-details" title={t("details")} />
            <dl>
              <Fact icon={Calendar} label={t("date")}>
                {singleDay ? (
                  startDate
                ) : (
                  <>
                    <span className="block">{startDate}</span>
                    <span className="block">
                      <ArrowRight className="text-ink-2 me-1.5 inline size-4 align-[-2px] rtl:-scale-x-100" aria-hidden="true" />
                      {endDate}
                    </span>
                    {diffDays > 1 && (
                      <span className="text-ink-2 block text-[13px] font-normal">{t("daysCount", { count: diffDays })}</span>
                    )}
                  </>
                )}
              </Fact>

              <Fact icon={Clock} label={t("time")}>
                <span className="tabular" dir="auto">
                  {dailyStartTime} – {dailyEndTime}
                </span>
                {!singleDay && <span className="text-ink-2 ms-2 text-[13px] font-normal">{t("daily")}</span>}
              </Fact>

              <Fact icon={LocationIcon} label={getLocationTypeLabel()}>
                <span dir="auto">{event.location}</span>
              </Fact>

              <Fact icon={ClipboardList} label={t("registration")}>
                <RegistrationBadge event={event} variant="pill" />
              </Fact>

              {showAttendance && (
                <Fact icon={UserCheck} label={t("attendance")}>
                  <span className="tabular">{t("attendeesCount", { count: attendanceData?.attendance_count ?? 0 })}</span>
                </Fact>
              )}

              {details && (
                <Fact icon={UserRound} label={t("responsible")}>
                  {details.responsible ? (
                    <bdi>{details.responsible.name}</bdi>
                  ) : (
                    <span className="text-ink-2 font-normal">{t("responsibleUnknown")}</span>
                  )}
                  {details.created_by && details.created_by.member_id !== details.responsible?.member_id && (
                    <span className="text-ink-2 block text-[13px] font-normal">
                      {t("createdBy", { name: isolate(details.created_by.name) })}
                    </span>
                  )}
                </Fact>
              )}

              <Fact icon={event.is_official ? Trophy : Users} label={t("eventType")}>
                {event.is_official ? t("official") : t("unofficial")}
              </Fact>

              {event.level && (
                <Fact icon={LEVEL_ICON[event.level]} label={t("level")}>
                  {tl(event.level)}
                </Fact>
              )}
            </dl>
          </section>

          <section aria-labelledby="event-description" className="panel flex flex-col gap-4">
            <SectionHead id="event-description" title={t("description")} />
            {event.description ? (
              <p dir="auto" className="max-w-[70ch] text-[15px] leading-relaxed break-words whitespace-pre-wrap">
                {event.description}
              </p>
            ) : (
              <p className="text-ink-2 text-sm">{t("noDescription")}</p>
            )}
          </section>


          <EventRecommendationsSection event={event} />
        </div>

        <div className="min-w-0 lg:col-start-2">
          <EventHistory eventId={event.id} />
        </div>
      </div>
    </>
  );
}
