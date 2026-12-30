"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ClipboardList, Globe, MapPin, SignalHigh, SignalLow, SignalMedium, Trophy, UserCheck, UserRound, Users, Clock, type LucideIcon } from "lucide-react";

import { EventHistory } from "@/components/events/event-history";
import { NextStepCard } from "@/components/events/next-step-card";
import { SectionHead } from "@/components/gdg";
import { PublishItem } from "@/components/publish-item";
import { RegistrationBadge } from "@/components/status-badge";
import { useEventContext } from "@/contexts/event-context";
import { useEventDetails } from "@/hooks/use-event";
import { useFormData } from "@/hooks/use-form-data";
import type { EventLevel } from "@/lib/api-types";
import { isolate, useFormatters } from "@/lib/format";
import { isEventLive } from "@/lib/event-lifecycle";
import { parseLocalDateTime } from "@/lib/utils";
import { Card } from "@/components/ui/card";

const LEVEL_ICON: Record<EventLevel, LucideIcon> = {
  beginner: SignalLow,
  intermediate: SignalMedium,
  advanced: SignalHigh,
};

function Fact({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="border-line flex items-start gap-3 border-b py-3 last:border-b-0 last:pb-0">
      <Icon className="text-ink-3 mt-1 size-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-col">
        <dt className="text-ink-2 text-[13px] leading-5">{label}</dt>
        <dd className="text-[16px] leading-6 font-bold break-words">{children}</dd>
      </div>
    </div>
  );
}

/** Getting an event ready: whether members see it yet, what they read about it, and who did what. */
export default function EventPrepPage() {
  const t = useTranslations("eventInfo");
  const tl = useTranslations("eventLevels");
  const fmt = useFormatters();
  const { event, refetch } = useEventContext();
  const { data: formData = null, refetch: refetchForm } = useFormData(event?.id ?? 0);
  // Who is responsible lives on /details (staff-only), not on the public event row.
  const { data: details } = useEventDetails(event?.id ?? 0, !!event);
  if (!event) return null;

  const time = (iso: string) => fmt.custom(parseLocalDateTime(iso), { hour: "numeric", minute: "2-digit" });
  const day = (iso: string) => fmt.custom(parseLocalDateTime(iso), { weekday: "long", day: "numeric", month: "long" });

  return (
    <>
      {/* While it is on, the card below already leads to attendance. */}
      {isEventLive(event) ? null : <NextStepCard event={event} />}
      <PublishItem
        event={event}
        formData={formData}
        onEventChange={async () => {
          await refetchForm();
          refetch?.();
        }}
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card aria-labelledby="event-description" className="flex flex-col gap-2">
            <SectionHead id="event-description" title={t("description")} />
            {event.description ? (
              <p dir="auto" className="max-w-[70ch] text-[16px] leading-relaxed break-words whitespace-pre-wrap">
                {event.description}
              </p>
            ) : (
              <p className="text-ink-2 text-[15px]">{t("noDescription")}</p>
            )}
          </Card>
          <EventHistory eventId={event.id} />
        </div>

        <Card aria-labelledby="event-details" className="max-lg:order-first">
          <SectionHead id="event-details" title={t("details")} />
          <dl>
            <Fact icon={Clock} label={t("time")}>
              {event.days.map((d) => (
                <span key={d.id} className="tabular block">
                  {day(d.starts_at)}
                  <span className="text-ink-2 block text-[14px] font-medium">
                    {time(d.starts_at)} – {time(d.ends_at)}
                  </span>
                </span>
              ))}
            </Fact>
            <Fact icon={event.location_type === "online" ? Globe : MapPin} label={event.location_type === "online" ? t("onlineEvent") : t("onsiteEvent")}>
              <span dir="auto">{event.location}</span>
            </Fact>
            <Fact icon={ClipboardList} label={t("registration")}>
              <RegistrationBadge event={event} variant="pill" />
            </Fact>
            {event.attendance_count ? (
              <Fact icon={UserCheck} label={t("attendance")}>
                {t("attendeesCount", { count: event.attendance_count })}
              </Fact>
            ) : null}
            {details ? (
              <Fact icon={UserRound} label={t("responsible")}>
                {details.responsible ? <bdi>{details.responsible.name}</bdi> : <span className="text-ink-2 font-medium">{t("responsibleUnknown")}</span>}
                {details.created_by && details.created_by.member_id !== details.responsible?.member_id ? (
                  <span className="text-ink-2 block text-[13px] font-medium">{t("createdBy", { name: isolate(details.created_by.name) })}</span>
                ) : null}
              </Fact>
            ) : null}
            <Fact icon={event.is_official ? Trophy : Users} label={t("eventType")}>
              {event.is_official ? t("official") : t("unofficial")}
            </Fact>
            {event.level ? (
              <Fact icon={LEVEL_ICON[event.level]} label={t("level")}>
                {tl(event.level)}
              </Fact>
            ) : null}
          </dl>
        </Card>
      </div>
    </>
  );
}
