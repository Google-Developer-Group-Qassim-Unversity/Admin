"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { CalendarRange } from "lucide-react";

import { BookDays } from "@/components/pipeline/booking-desk";
import { ExceptionsList } from "@/components/pipeline/exceptions";
import { usePipelineRole } from "@/components/pipeline/roles";
import { PipelineGate } from "@/components/pipeline/shared";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/hooks/use-access";
import type { PipelineMe } from "@/lib/pipeline-types";

/** Booking days for an event, and nothing else. Closing days and answering for them is `/pipeline/days`. */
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
  const canBook = can("pipeline.request");

  return (
    <>
      <PageHeader title={t(canBook ? "title" : "titleLook")}>
        {can("pipeline.bans") || can("pipeline.answer_exceptions") ? (
          <Button asChild variant="outline">
            <Link href="/pipeline/days">
              <CalendarRange />
              {t("titleDays")}
            </Link>
          </Button>
        ) : null}
      </PageHeader>
      <BookDays me={me} ownIds={role.ownDepartmentIds} canBook={canBook} />
      <ExceptionsList />
    </>
  );
}
