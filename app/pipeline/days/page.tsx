"use client";

import { useTranslations } from "next-intl";

import { CloseDays } from "@/components/pipeline/booking-desk";
import { ExceptionsList } from "@/components/pipeline/exceptions";
import { usePipelineRole } from "@/components/pipeline/roles";
import { PipelineGate } from "@/components/pipeline/shared";
import { PageHeader } from "@/components/page-header";
import { useAccess } from "@/hooks/use-access";
import type { PipelineMe } from "@/lib/pipeline-types";

/** Which days the club can book: closing and opening them, and answering who asks for one that can't be. */
export default function BookingDaysPage() {
  return (
    <div className="flex w-full max-w-[1280px] flex-col gap-5">
      <PipelineGate>{(me) => <Days me={me} />}</PipelineGate>
    </div>
  );
}

function Days({ me }: { me: PipelineMe }) {
  const t = useTranslations("booking");
  const { can } = useAccess();
  const role = usePipelineRole(me);
  return (
    <>
      <PageHeader title={t("titleDays")} />
      <ExceptionsList answering />
      {can("pipeline.bans") ? <CloseDays ownIds={role.ownDepartmentIds} /> : null}
    </>
  );
}
