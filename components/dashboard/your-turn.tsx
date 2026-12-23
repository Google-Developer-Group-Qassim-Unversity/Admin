"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { CalendarPlus, CheckCircle2, Hourglass, Timer } from "lucide-react";

import { FeatureCard } from "@/components/feature-card";
import { IconTile, StepDots } from "@/components/gdg";
import { Countdown } from "@/components/pipeline/countdown";
import { useTimeAgo } from "@/lib/format";
import { STAGE_ICON, TEAM_ICON, stepsFor, useDepartmentName, useFormatDateRange, useStageWords } from "@/components/pipeline/shared";
import { TeamActionButtons } from "@/components/pipeline/team-actions";
import { stageToneFor } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePipelineRequest } from "@/hooks/use-pipeline";
import type { EventRequestSummary, InboxItem } from "@/lib/pipeline-types";

type Why = "returned" | "hold" | "lost" | "ready";

/**
 * Which of the caller's own requests is waiting on them, most urgent first: a
 * returned request is on a fix clock, a held draft on a hold clock, a request
 * that lost its dates needs new ones, and a ready one needs publishing.
 */
export function waitingOnYou(requests: EventRequestSummary[]) {
  const now = new Date().toISOString();
  const out: { request: EventRequestSummary; why: Why }[] = [];
  for (const r of requests) {
    if (r.stage === "returned") out.push({ request: r, why: "returned" });
    else if (r.stage === "draft" && (r.undated_reason || !r.start_date || (r.hold_expires_at && r.hold_expires_at <= now)))
      out.push({ request: r, why: "lost" });
    else if (r.stage === "draft") out.push({ request: r, why: "hold" });
    else if (r.stage === "ready") out.push({ request: r, why: "ready" });
  }
  const rank: Record<Why, number> = { returned: 0, hold: 1, lost: 2, ready: 3 };
  return out.sort(
    (a, b) =>
      rank[a.why] - rank[b.why] ||
      (a.request.hold_expires_at ?? "9").localeCompare(b.request.hold_expires_at ?? "9") ||
      (a.request.start_date ?? "9").localeCompare(b.request.start_date ?? "9"),
  );
}

/** The line over a feature card's title: whose turn it is, and the clock when one is running. */
function Eyebrow({ id, children, clock }: { id: string; children: React.ReactNode; clock?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5">
      <h2 id={id} className="text-ink-2 text-[14px] font-bold">
        {children}
      </h2>
      {clock ? <span className="text-yellow-ink inline-flex items-center gap-1.5 text-[13px] font-bold">{clock}</span> : null}
    </div>
  );
}

/** What the card is about: the request's title, whose it is and when, and how far it has come. */
function CardRequest({ request, note }: { request: EventRequestSummary; note?: React.ReactNode }) {
  const tp = useTranslations("pipeline");
  const departmentName = useDepartmentName();
  const formatRange = useFormatDateRange();
  const stageWords = useStageWords();
  return (
    <>
      <h3 className="line-clamp-2 text-[20px] leading-snug font-extrabold">
        <bdi>{request.title || tp("requests.untitled")}</bdi>
      </h3>
      <p className="text-ink-2 text-[14px]">
        <bdi>{departmentName(request.department)}</bdi> ·{" "}
        <span className="tabular">{request.start_date ? formatRange(request.start_date, request.end_date) : tp("requests.noDates")}</span>
      </p>
      {note ? <p className="text-[14px] font-medium text-pretty">{note}</p> : null}
      <div className="text-ink-2 mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px]">
        <StepDots {...stepsFor(request.stage)} label={stageWords(request.stage)} />
        <span aria-hidden="true">{stageWords(request.stage)}</span>
      </div>
    </>
  );
}

const MORE = "text-ink-2 hover:text-foreground inline-flex min-h-8 items-center justify-center text-[13px] font-bold underline-offset-3 hover:underline";

/**
 * The one feature card on a page: the request that is waiting on the reader,
 * with its clock, how far it has come and the action that moves it. When their
 * own department has nothing, the oldest task waiting on their team takes it.
 */
export function YourTurn({
  waiting,
  teamTasks = [],
  isPending,
  showMore = true,
}: {
  waiting: ReturnType<typeof waitingOnYou>;
  /** What waits on the caller's teams, oldest first. Takes the card when their own department has nothing. */
  teamTasks?: InboxItem[];
  isPending: boolean;
  /** Say how many more wait. Off where the page lists them right below. */
  showMore?: boolean;
}) {
  const t = useTranslations("dashboard.yourTurn");
  const first = waiting[0];
  const { data: detail } = usePipelineRequest(first?.request.id ?? "", { enabled: !!first });

  if (isPending) return <Skeleton className="h-44 w-full rounded-4xl" />;
  if (!first && teamTasks[0]) return <TeamTaskCard item={teamTasks[0]} more={teamTasks.length - 1} />;
  if (!first) {
    return (
      <section className="bg-card border-line flex items-center gap-3 rounded-xl border px-4 py-4">
        <IconTile tone="green" icon={CheckCircle2} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="text-[16px] font-bold">{t("noneTitle")}</h2>
          <p className="text-ink-2 text-[14px]">{t("noneBody")}</p>
        </div>
        <Button asChild variant="outline" className="shrink-0 max-sm:hidden">
          <Link href="/pipeline?book=1">
            <CalendarPlus />
            {t("book")}
          </Link>
        </Button>
      </section>
    );
  }

  return <TurnCard request={first.request} why={first.why} detail={detail} more={showMore ? waiting.length - 1 : 0} />;
}

function TurnCard({
  request,
  why,
  detail,
  more,
}: {
  request: EventRequestSummary;
  why: Why;
  detail: ReturnType<typeof usePipelineRequest>["data"];
  more: number;
}) {
  const t = useTranslations("dashboard.yourTurn");
  const tp = useTranslations("pipeline");
  const returned = why === "returned";
  const missing = detail?.missing.filter((f) => f !== "dates") ?? [];

  const clock =
    why === "hold" && request.hold_expires_at && detail ? (
      <>
        <Hourglass className="size-4" aria-hidden="true" />
        {t("holdEnds")}
        <Countdown until={request.hold_expires_at} serverNow={detail.now} format="clock" plain />
      </>
    ) : returned && detail?.return_due_at ? (
      <>
        <Timer className="size-4" aria-hidden="true" />
        {tp("review.fixWithin")}
        <Countdown until={detail.return_due_at} serverNow={detail.now} format="clock" plain />
      </>
    ) : null;

  const note =
    why === "hold" && detail
      ? missing.length
        ? tp("submit.stillMissing", { count: missing.length })
        : tp("submit.complete")
      : why === "lost"
        ? tp(request.undated_reason === "day_banned" ? "request.lostDatesBanned" : "request.lostDatesExpired")
        : why === "ready"
          ? t("readyNote")
          : returned
            ? detail?.return_notes
              ? <span className="line-clamp-3" dir="auto">{detail.return_notes}</span>
              : t("returnedNote")
            : null;

  return (
    <FeatureCard
      aria-labelledby="your-turn"
      lead={<IconTile tone={stageToneFor(request.stage, true)} icon={STAGE_ICON[request.stage]} size="lg" className="@max-md:hidden" />}
      actions={
        <>
          <Button asChild size="lg">
            <Link href={`/pipeline/requests/${request.id}`}>{t(`action.${why}`)}</Link>
          </Button>
          {more > 0 ? (
            <Link href="/pipeline?view=department" className={MORE}>
              {t("more", { count: more })}
            </Link>
          ) : null}
        </>
      }
    >
      <Eyebrow id="your-turn" clock={clock}>{t("title")}</Eyebrow>
      <CardRequest request={request} note={note} />
    </FeatureCard>
  );
}

/**
 * A team's task in the feature card: the oldest request waiting on one of the
 * caller's teams. Media finishes with one button, right here. Design finishes
 * with its poster and Logistics by confirming the event, both on the request.
 */
function TeamTaskCard({ item, more }: { item: InboxItem; more: number }) {
  const t = useTranslations("dashboard.yourTurn");
  const timeAgo = useTimeAgo();
  const request = item.request;
  const media = item.team === "media";
  const { data: detail } = usePipelineRequest(request.id, { enabled: media });

  return (
    <FeatureCard
      aria-labelledby="team-task"
      lead={<IconTile tone="yellow" icon={TEAM_ICON[item.team]} size="lg" className="@max-md:hidden" />}
      actions={
        <>
          {media ? detail ? <TeamActionButtons request={detail} /> : <Skeleton className="h-11 rounded-full" /> : null}
          <Button asChild size="lg" variant={media ? "outline" : "default"}>
            <Link href={`/pipeline/requests/${request.id}`}>{media ? t("teamOpen") : t(`teamDo.${item.team}`)}</Link>
          </Button>
          {more > 0 ? (
            <Link href={`/pipeline?view=${item.team}`} className={MORE}>
              {t("teamMore", { count: more })}
            </Link>
          ) : null}
        </>
      }
    >
      <Eyebrow id="team-task">{t("teamTitle")}</Eyebrow>
      <CardRequest request={request} note={item.opened_at ? t("teamArrived", { ago: timeAgo(item.opened_at) }) : null} />
    </FeatureCard>
  );
}
