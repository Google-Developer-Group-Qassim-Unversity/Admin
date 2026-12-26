"use client";

import * as React from "react";
import Link from "next/link";
import { FileInput, UserMinus, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";

import { SectionHead } from "@/components/gdg";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useEventContext } from "@/contexts/event-context";
import { useAccess } from "@/hooks/use-access";
import { useEventAttendance } from "@/hooks/use-event";

import { AttendanceListCard } from "./attendance-list-card";
import { EventFeedbackCard } from "./feedback-card";
import { ManageAttendanceDialog } from "./manage-attendance-dialog";
import { QRCodeCard } from "./qr-code-card";
import type { Tab } from "./types";

/** Taking attendance: the code or the camera first, the other ways to record it beside them, then who came. */
export default function EventAttendancePage() {
  const t = useTranslations("attendance.page");
  const { event } = useEventContext();
  const { can } = useAccess();
  const [selectedDay, setSelectedDay] = React.useState("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [job, setJob] = React.useState<Tab>("mark");
  const [open, setOpen] = React.useState(false);

  const { data, isLoading, isFetching, refetch } = useEventAttendance(event?.id ?? 0, selectedDay, true);
  // The list can be filtered to one day; removing somebody needs everyone.
  const { data: everyone } = useEventAttendance(event?.id ?? 0, "all", true);

  if (!event) return null;

  const published = event.status === "published";
  const canTake = published && can("attendance.take", event.department_id);
  const canImport = published && can("attendance.backfill", event.department_id);
  const start = (next: Tab) => {
    setJob(next);
    setOpen(true);
  };

  return (
    <>
      {published ? null : (
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1 basis-60">
            <h2 className="text-[19px] font-extrabold">{t(event.status === "cancelled" ? "cancelled.title" : "draft.title")}</h2>
            <p className="text-ink-2 text-[15px]">{t(event.status === "cancelled" ? "cancelled.body" : "draft.body")}</p>
          </div>
          <Button asChild variant="outline">
            <Link href={event.status === "draft" && event.in_pipeline_request_id ? `/pipeline/requests/${event.in_pipeline_request_id}` : `/events/${event.id}`}>{t("toPrep")}</Link>
          </Button>
        </Card>
      )}

      <div className="grid w-full min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        {canTake || canImport ? (
          <div className="flex min-w-0 flex-col gap-6">
            {canTake ? <QRCodeCard eventId={event.id} days={event.days} /> : null}
            <Card aria-labelledby="attendance-other" >
              <SectionHead id="attendance-other" title={t("other.title")} />
              <p className="text-ink-2 pb-4 text-[15px] text-pretty">{t("other.body")}</p>
              <div className="flex flex-wrap gap-2 max-sm:flex-col">
                {canTake ? (
                  <Button variant="outline" onClick={() => start("mark")}>
                    <UserPlus />
                    {t("other.mark")}
                  </Button>
                ) : null}
                {canImport ? (
                  <Button variant="outline" onClick={() => start("backfill")}>
                    <FileInput />
                    {t("other.import")}
                  </Button>
                ) : null}
                {canTake && everyone?.attendance_count ? (
                  <Button variant="ghost" onClick={() => start("remove")}>
                    <UserMinus />
                    {t("other.remove")}
                  </Button>
                ) : null}
              </div>
            </Card>
          </div>
        ) : null}

        <AttendanceListCard
          days={event.days}
          attendanceCount={data?.attendance_count ?? 0}
          attendanceData={data?.attendance}
          isLoading={isLoading}
          isFetching={isFetching}
          onRefresh={() => refetch()}
          selectedDay={selectedDay}
          onSelectedDayChange={setSelectedDay}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
        />
      </div>

      {can("attendance.feedback_view", event.department_id) ? <EventFeedbackCard eventId={event.id} /> : null}

      <ManageAttendanceDialog open={open} onOpenChange={setOpen} initialTab={job} eventId={event.id} days={event.days} attendanceData={everyone?.attendance} />
    </>
  );
}
