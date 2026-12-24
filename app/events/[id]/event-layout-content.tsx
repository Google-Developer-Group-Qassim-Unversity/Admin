"use client";

import { useSearchParams, usePathname } from "next/navigation";
import Link from "next/link";
import * as React from "react";
import { CalendarX, Pencil } from "lucide-react";

import { EventActionSlotContext } from "@/components/event-action";
import { EventHeader } from "@/components/event-header";
import { Button } from "@/components/ui/button";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { useAccess } from "@/hooks/use-access";
import { useOwedCertificatesOf, useReader } from "@/hooks/use-journeys";
import { STOPS, journeyOfEvent, type Stop } from "@/lib/journey";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { EventProvider } from "@/contexts/event-context";
import { useEvent } from "@/hooks/use-event";
import { ApiRequestError } from "@/lib/api/errors";
import { useTranslations } from "next-intl";

const PATHS: Record<Stop, string> = { prep: "", applicants: "/responses", attendance: "/attendance", points: "/points", wrap: "/content" };

export function EventLayoutContent({ eventId, children }: { eventId: string; children: React.ReactNode }) {
  const t = useTranslations("eventLayout");
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const { data: event, isLoading, error, refetch } = useEvent(eventId);
  const [slot, setSlot] = React.useState<HTMLElement | null>(null);
  const { can } = useAccess();
  const { reader } = useReader();
  const [now] = React.useState(() => Date.now());
  const owed = useOwedCertificatesOf(event, now);

  const fromPoints = searchParams.get("from") === "points";
  const backHref = fromPoints ? "/points" : "/events";
  const backLabel = fromPoints ? t("backToPoints") : t("backToEvents");

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 lg:mx-0" aria-busy="true">
        <Skeleton className="h-[380px] w-full rounded-4xl" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    );
  }

  if (error && !(error instanceof ApiRequestError && error.isNotFound)) {
    return (
      <Alert variant="destructive" className="mx-auto max-w-2xl">
        <CalendarX className="size-4" />
        <AlertTitle>{t("errorPrefix", { message: error.message })}</AlertTitle>
      </Alert>
    );
  }

  if (error || !event) {
    return (
      <Empty className="min-h-[60vh]">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CalendarX />
          </EmptyMedia>
          <EmptyTitle>{t("eventNotFound")}</EmptyTitle>
          <EmptyDescription>{t("eventNotFoundDescription")}</EmptyDescription>
        </EmptyHeader>
        <Button asChild>
          <Link href="/events">{t("goBackToEvents")}</Link>
        </Button>
      </Empty>
    );
  }

  const cancelled = event.status === "cancelled";
  // A cancelled event keeps its place on the line; the line under its name says it was cancelled.
  const found = journeyOfEvent({ ...event, status: cancelled ? "draft" : event.status, in_pipeline_request_id: null }, reader, now, owed)!;
  // A draft whose day passed is over, but it never left preparation.
  const journey = found.say.key === "oldDraft" ? { ...found, at: 0 } : found;
  // A draft the pipeline holds is prepared on its request.
  const held = event.status === "draft" ? (event.in_pipeline_request_id ?? null) : null;
  const root = `/events/${eventId}`;
  const looking = STOPS.find((stop) => pathname.replace(/\/$/, "") === `${root}${PATHS[stop]}`);
  const notes: Partial<Record<Stop, string>> = {
    attendance: event.attendance_count ? t("attended", { count: event.attendance_count }) : undefined,
    wrap: owed ? t("certificatesLeft", { count: owed }) : undefined,
  };

  return (
    <EventProvider event={event} isLoading={isLoading} error={error} refetch={refetch}>
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 lg:mx-0">
        <EventHeader
          actionRef={setSlot}
          journey={journey}
          back={{ href: backHref, label: backLabel }}
          looking={looking}
          stops={STOPS.map((stop) => ({
            key: stop,
            href: stop === "prep" && held ? `/pipeline/requests/${held}` : `${root}${PATHS[stop]}`,
            note: notes[stop],
          }))}
          place={event.location}
          online={event.location_type === "online"}
          link={held ? null : { id: event.id, open: event.status === "published" }}
          status={cancelled ? <span className="text-red-ink">{t("cancelled")}</span> : undefined}
          actions={
            !held && can("events.edit", event.department_id) ? (
              <Button asChild variant="outline" className="shrink-0 max-sm:size-[52px] max-sm:p-0">
                <Link href={`${root}/edit`} aria-current={pathname === `${root}/edit` ? "page" : undefined}>
                  <Pencil />
                  <span className="max-sm:sr-only">{t("edit")}</span>
                </Link>
              </Button>
            ) : null
          }
        />
        <div className="flex flex-col gap-6">
          <EventActionSlotContext value={slot}>{children}</EventActionSlotContext>
        </div>
      </div>
    </EventProvider>
  );
}
