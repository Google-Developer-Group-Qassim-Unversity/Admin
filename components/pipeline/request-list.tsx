"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Hourglass } from "lucide-react";

import { LIST_ROW, RowChevron } from "@/components/list-card";
import { IconTile, StepDots, INK } from "@/components/gdg";
import { TeamsLine, isMyTurn, whoseTurn, type PipelineRole } from "@/components/pipeline/roles";
import {
  STAGE_ICON,
  stepsFor,
  useDepartmentName,
  useFormatDays,
  useStageWords,
} from "@/components/pipeline/shared";
import { StageBadge, STAGE_TONE, stageToneFor } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import type { EventRequestSummary } from "@/lib/pipeline-types";

/** "14h 32m" until an ISO time, from the browser's clock. Rows only; a feature card uses the server's clock. */
function useHoldLeft() {
  const t = useTranslations("pipeline.countdown");
  return (until: string) => {
    const left = new Date(until).getTime() - Date.now();
    if (left <= 0) return t("expired");
    const minutes = Math.floor(left / 60000);
    return t("left", { hours: Math.floor(minutes / 60), minutes: String(minutes % 60).padStart(2, "0") });
  };
}

/**
 * One request: its stage's icon, the title, who and when, then how far it has
 * come and one note on where it stands. While teams have it, the note names
 * each team and how far it has got; otherwise it's the stage. A held draft
 * also shows how long its hold has left. In a narrow list the progress goes
 * under the title.
 *
 * Given the reader's `role`, a stage that is someone else's move loses its
 * "your move" yellow: a super admin's list of every department must not read
 * as a list of chores.
 */
export function RequestRow({
  request,
  role,
  showDepartment = true,
  extra,
  className,
}: {
  request: EventRequestSummary;
  role?: PipelineRole;
  showDepartment?: boolean;
  /** A trailing note, e.g. how long it has waited. */
  extra?: React.ReactNode;
  className?: string;
}) {
  const t = useTranslations("pipeline");
  const departmentName = useDepartmentName();
  const formatDays = useFormatDays();
  const stageWords = useStageWords();
  const holdLeft = useHoldLeft();
  const mine = role ? isMyTurn(role, request) : true;
  const withTeams = Boolean(role) && whoseTurn(request)?.kind === "teams";
  const tone = role ? stageToneFor(request.stage, mine) : STAGE_TONE[request.stage];
  const note =
    request.stage === "draft" && request.hold_expires_at ? (
      <span className={cn("inline-flex items-center gap-1 font-bold whitespace-nowrap", mine ? INK.yellow : "text-ink-2")}>
        <Hourglass className="size-3.5" aria-hidden="true" />
        <span className="tabular">{holdLeft(request.hold_expires_at)}</span>
      </span>
    ) : (
      extra
    );

  return (
    <Link href={`/pipeline/requests/${request.id}`} className={cn(LIST_ROW, className)}>
      <IconTile tone={tone} icon={STAGE_ICON[request.stage]} className="max-@xl:self-start max-@xl:mt-0.5" />
      <span className="flex min-w-0 flex-1 flex-col gap-2 @xl:flex-row @xl:items-center @xl:gap-4">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="cut-name line-clamp-2 text-[15px] leading-snug font-bold"><bdi>{request.title || t("requests.untitled")}</bdi></b>
          <span className="text-ink-2 flex min-w-0 gap-1 text-[13px]">
            {showDepartment ? (
              <>
                <bdi className="truncate">{departmentName(request.department)}</bdi>
                <span aria-hidden="true">·</span>
              </>
            ) : null}
            <span className="tabular shrink-0">{request.dates ? formatDays(request.dates) : t("requests.noDates")}</span>
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] @xl:w-[240px] @xl:shrink-0">
          <StepDots {...stepsFor(request.stage)} tone={tone === "neutral" ? "gray" : tone} label={stageWords(request.stage)} />
          {withTeams ? <TeamsLine request={request} /> : <StageBadge stage={request.stage} tone={tone} />}
          {note ? <span className="text-ink-2 basis-full @xl:hidden">{note}</span> : null}
        </span>
        <span className="text-ink-2 hidden w-29 shrink-0 text-[13px] @xl:block">{note}</span>
      </span>
      <RowChevron />
    </Link>
  );
}

export function RequestRowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <Card as="div" flush>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="border-line flex min-h-16 items-center gap-3 border-b px-4 py-2.5 last:border-b-0">
          <Skeleton className="size-10 rounded-[14px]" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </Card>
  );
}

/** A list of requests in a card, with its loading and empty states. */
export function RequestList({
  items,
  isPending,
  empty,
  role,
  showDepartment = true,
  extra,
}: {
  items: EventRequestSummary[] | undefined;
  isPending: boolean;
  empty: React.ReactNode;
  role?: PipelineRole;
  showDepartment?: boolean;
  extra?: (request: EventRequestSummary) => React.ReactNode;
}) {
  if (isPending) return <RequestRowsSkeleton />;
  return (
    <Card as="div" flush>
      {items?.length ? (
        <ul>
          {items.map((r) => (
            <li key={r.id} className="last:*:border-b-0">
              <RequestRow request={r} role={role} showDepartment={showDepartment} extra={extra?.(r)} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState>{empty}</EmptyState>
      )}
    </Card>
  );
}
