"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { BookDays, CloseDays, DirectDays } from "@/components/pipeline/booking-desk";
import { ExceptionsList } from "@/components/pipeline/exceptions";
import { usePipelineRole } from "@/components/pipeline/roles";
import { PipelineGate } from "@/components/pipeline/shared";
import { PageHeader } from "@/components/page-header";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/hooks/use-access";
import type { PipelineMe } from "@/lib/pipeline-types";

export default function BookingPage() {
  return (
    <div className="flex w-full max-w-[1280px] flex-col gap-5">
      <PipelineGate>
        {(me) => (
          // useSearchParams needs a boundary so the page can still prerender.
          <React.Suspense fallback={<Skeleton className="h-[560px] w-full rounded-xl" />}>
            <Booking me={me} />
          </React.Suspense>
        )}
      </PipelineGate>
    </div>
  );
}

type Mode = "book" | "direct" | "close";

/**
 * The club's days. A department books some for an event, Logistics closes and
 * opens them, and whoever may create an event without the teams picks any day
 * at all. One calendar for the three, with one panel that answers every tap.
 */
function Booking({ me }: { me: PipelineMe }) {
  const t = useTranslations("booking");
  const router = useRouter();
  const params = useSearchParams();
  const { can } = useAccess();
  const role = usePipelineRole(me);
  const modes: Mode[] = [
    ...(can("pipeline.request") ? (["book"] as const) : []),
    ...(can("events.create_direct") ? (["direct"] as const) : []),
    ...(can("pipeline.bans") ? (["close"] as const) : []),
  ];
  const mode = modes.find((m) => m === params.get("mode")) ?? modes[0];

  return (
    <>
      <PageHeader title={t(mode === "close" ? "titleClose" : mode ? "title" : "titleDays")} />
      {modes.length > 1 ? (
        <SegmentedControl
          label={t("modes.label")}
          value={mode}
          onValueChange={(m) => router.replace(m === modes[0] ? "/pipeline" : `/pipeline?mode=${m}`, { scroll: false })}
          options={modes.map((m) => ({ value: m, label: t(`modes.${m}`) }))}
          className="sm:w-fit sm:*:flex-auto sm:*:px-5 sm:*:whitespace-nowrap"
        />
      ) : null}
      <ExceptionsList answering />
      {mode === "direct" ? (
        <DirectDays ownIds={role.ownDepartmentIds} />
      ) : mode === "close" ? (
        <CloseDays ownIds={role.ownDepartmentIds} />
      ) : (
        <BookDays me={me} ownIds={role.ownDepartmentIds} canBook={mode === "book"} />
      )}
      <ExceptionsList />
    </>
  );
}
