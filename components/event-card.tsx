"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronRight, Users } from "lucide-react";

import { EventPoster, EventThumb, eventTone, useDepartmentName, useEventDates } from "@/components/event-bits";
import { INK, StateDot } from "@/components/gdg";
import { RegistrationBadge } from "@/components/status-badge";
import type { Event } from "@/lib/api-types";
import { resolveLifecycleState } from "@/lib/event-lifecycle";
import { nextStepFor } from "@/lib/event-next-step";
import { cn } from "@/lib/utils";

/**
 * The step this event is waiting for, as a link. Plain words: in a list where
 * most rows wait for something, a coloured button on each row says nothing.
 * Only a step that is late gets a colour.
 */
export function NextStepLink({ event, now, className }: { event: Event; now: number; className?: string }) {
  const t = useTranslations("events.nextStep");
  const step = nextStepFor(event, new Date(now));
  if (step.key === "done" || step.key === "cancelled") {
    return <span className={cn("text-ink-3 text-[13px]", className)}>{t(step.key)}</span>;
  }
  return (
    <Link
      href={step.href}
      className={cn(
        "focus-visible:outline-ring relative z-10 inline-flex min-h-9 items-center gap-1 rounded-lg text-[14px] font-bold whitespace-nowrap underline-offset-4 outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-11",
        step.urgency === "overdue" && "text-red-ink",
        className,
      )}
    >
      {t(step.key)}
      <ChevronRight className="size-4 rtl:-scale-x-100" aria-hidden="true" />
    </Link>
  );
}

/**
 * One event as a phone row: poster, title, one quiet line (its state, when and
 * where), then the step it is waiting for. The whole row opens the event; the
 * step goes straight to that step.
 */
export function EventRow({ event, now }: { event: Event; now: number }) {
  const t = useTranslations("events");
  const dates = useEventDates();
  const departmentName = useDepartmentName();
  const dept = departmentName(event);
  const lifecycle = resolveLifecycleState(event, now);
  const showRegistration = lifecycle === "upcoming";
  const showAttendance = lifecycle === "live" || lifecycle === "ended";
  const step = nextStepFor(event, new Date(now));
  const waits = step.key !== "done" && step.key !== "cancelled";

  return (
    <li className="border-line has-[a:active]:bg-surface-2 relative flex items-start gap-3 border-b px-4 py-3.5 last:border-b-0">
      <EventThumb event={event} className="mt-0.5 w-11" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="line-clamp-2 text-[16px] leading-snug font-bold">
          <Link
            href={`/events/${event.id}`}
            className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-ring"
          >
            <bdi>{event.name}</bdi>
          </Link>
        </h3>
        <p className="text-ink-2 flex min-w-0 items-center gap-x-2 text-[14px]">
          <span className={cn("inline-flex shrink-0 items-center gap-1.5 font-bold", INK[eventTone(event, now)])}>
            <StateDot tone={eventTone(event, now)} className="size-[7px]" />
            {t(`lifecycle.${lifecycle}`)}
          </span>
          <span className="tabular shrink-0">{dates.day(event.start_datetime)}</span>
          {event.location ? (
            <>
              <span className="sr-only">{t("card.location")}</span>
              <span className="truncate" dir="auto">
                {event.location}
              </span>
            </>
          ) : dept ? (
            <span className="truncate" dir="auto">
              {dept}
            </span>
          ) : null}
        </p>
        {waits || showRegistration || showAttendance ? (
          <div className="flex flex-wrap items-center gap-x-4">
            {waits ? <NextStepLink event={event} now={now} /> : null}
            {showRegistration ? <RegistrationBadge event={event} now={now} /> : null}
            {showAttendance ? (
              <Link
                href={`/events/${event.id}/attendance`}
                className="text-ink-2 hover:text-foreground relative z-10 inline-flex min-h-9 items-center gap-1 text-[13px] font-medium pointer-coarse:min-h-11"
              >
                <Users className="size-3.5" aria-hidden="true" />
                <span className="sr-only">{t("card.attendance")}</span>
                <span className="tabular">{event.attendance_count ?? 0}</span>
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
      <ChevronRight className="text-ink-3 mt-1 size-[18px] shrink-0 rtl:-scale-x-100" aria-hidden="true" />
    </li>
  );
}

/**
 * The poster view: the poster leads, with the state as a dot and the title
 * under it. For browsing a term's events
 * by their artwork.
 */
export function EventPosterTile({ event, now }: { event: Event; now: number }) {
  const t = useTranslations("events");
  const dates = useEventDates();
  const departmentName = useDepartmentName();
  const dept = departmentName(event);
  const lifecycle = resolveLifecycleState(event, now);

  return (
    <li className="group relative flex flex-col gap-2">
      <EventPoster
        event={event}
        sizes="(min-width: 1280px) 20vw, (min-width: 768px) 30vw, 100vw"
        iconClassName="size-7"
        titled
        className="w-full rounded-[18px] transition-shadow group-hover:shadow-[var(--shadow-lift)]"
      />
      <div className="flex flex-col gap-1 px-0.5">
        <div className="flex items-center gap-2">
          <StateDot tone={eventTone(event, now)} />
          <span className="text-ink-2 text-[12.5px] font-bold">{t(`lifecycle.${lifecycle}`)}</span>
          <span className="text-ink-2 tabular ms-auto text-[12.5px]">{dates.day(event.start_datetime)}</span>
        </div>
        <h3 className="line-clamp-2 text-[15px] leading-snug font-bold">
          <Link
            href={`/events/${event.id}`}
            className="outline-none after:absolute after:inset-0 after:rounded-[18px] focus-visible:after:outline-2 focus-visible:after:outline-ring"
          >
            <bdi>{event.name}</bdi>
          </Link>
        </h3>
        {dept ? (
          <p className="text-ink-2 truncate text-[13px]" dir="auto">
            {dept}
          </p>
        ) : null}
      </div>
    </li>
  );
}
