"use client";

import { useTranslations } from "next-intl";

import { BookingDesk } from "@/components/pipeline/booking-desk";
import { ExceptionsList } from "@/components/pipeline/exceptions";
import { usePipelineRole } from "@/components/pipeline/roles";
import { PipelineGate } from "@/components/pipeline/shared";
import { PageHeader } from "@/components/page-header";
import { useAccess } from "@/hooks/use-access";
import type { PipelineMe } from "@/lib/pipeline-types";

/** The club's days: booking one, closing one, and answering who asks for one that can't be booked. */
export default function BookingPage() {
  return (
    <div className="flex w-full max-w-[1280px] flex-col gap-5">
      <PipelineGate>{(me) => <Booking me={me} />}</PipelineGate>
    </div>
  );
}

function Booking({ me }: { me: PipelineMe }) {
  const t = useTranslations("booking");
  const { can } = useAccess();
  const role = usePipelineRole(me);
  return (
    <>
      <PageHeader title={t(can("pipeline.request") ? "title" : "titleLook")} />
      <ExceptionsList answering />
      <BookingDesk me={me} ownIds={role.ownDepartmentIds} />
      <ExceptionsList />
    </>
  );
}
