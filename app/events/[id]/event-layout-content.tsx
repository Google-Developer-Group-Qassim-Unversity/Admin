"use client";

import { useSearchParams, usePathname } from "next/navigation";
import Link from "next/link";
import * as React from "react";
import { CalendarX, Pencil } from "lucide-react";

import { EventActionSlotContext } from "@/components/event-action";
import { EventHeader } from "@/components/event-header";
import type { LineStep } from "@/components/event-line";
import { Button } from "@/components/ui/button";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { useAccess } from "@/hooks/use-access";
import { useOwedCertificatesOf, useReader } from "@/hooks/use-journeys";
import { REQUEST_STEPS, journeyOfEvent, journeyOfRequest, stopped, type Step } from "@/lib/journey";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { EventProvider } from "@/contexts/event-context";
import { useEvent } from "@/hooks/use-event";
import { usePipelineRequest } from "@/hooks/use-pipeline";
import { ApiRequestError } from "@/lib/api/errors";
import { useTranslations } from "next-intl";

/** The steps with a page of the event's own. */
const PATHS = { applicants: "/responses", attendance: "/attendance", points: "/points", wrap: "/content" } as const;

export function EventLayoutContent({ eventId, children }: { eventId: string; children: React.ReactNode }) {
  const t = useTranslations("eventLayout");
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const { data: event, isLoading, error, refetch } = useEvent(eventId);
  const [slot, setSlot] = React.useState<HTMLElement | null>(null);
  const { can, canOpen } = useAccess();
  const { reader } = useReader();
  const [now] = React.useState(() => Date.now());
  const owed = useOwedCertificatesOf(event, now);
  // A draft the pipeline holds is prepared on its request, which knows whose turn it is.
  const held = event?.status === "draft" ? (event.in_pipeline_request_id ?? null) : null;
  const { data: heldBy } = usePipelineRequest(held ?? "", { enabled: !!held && canOpen("/pipeline") });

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
  const standing =
    (heldBy && journeyOfRequest(heldBy, reader, now)) ||
    journeyOfEvent({ ...event, status: cancelled ? "draft" : event.status, in_pipeline_request_id: null }, reader, now, owed)!;
  const journey = cancelled ? { ...standing, line: stopped(standing.line) } : standing;
  const root = `/events/${eventId}`;
  const here = pathname.replace(/\/$/, "");
  // Its overview is the event's own details, but the line stays open on what is happening now.
  const looking =
    (Object.keys(PATHS) as (keyof typeof PATHS)[]).find((step) => here === `${root}${PATHS[step]}`) ??
    (event.status === "draft" && here === root ? "event" : undefined);
  const request = event.pipeline_request_id && canOpen("/pipeline") ? `/pipeline/requests/${event.pipeline_request_id}` : null;
  const steps: Partial<Record<Step, LineStep>> = {
    ...Object.fromEntries(REQUEST_STEPS.map((step) => [step, { href: request ? `${request}?step=${step}` : null }])),
    ...Object.fromEntries(Object.entries(PATHS).map(([step, path]) => [step, { href: `${root}${path}` }])),
  };
  steps.event = { href: root };
  if (!event.pipeline_request_id) steps.publish = { href: root };
  if (event.attendance_count) steps.attendance!.note = t("attended", { count: event.attendance_count });
  if (owed) steps.wrap!.note = t("certificatesLeft", { count: owed });

  return (
    <EventProvider event={event} isLoading={isLoading} error={error} refetch={refetch}>
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 lg:mx-0">
        <EventHeader
          actionRef={setSlot}
          journey={journey}
          back={{ href: backHref, label: backLabel }}
          looking={looking}
          steps={steps}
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
