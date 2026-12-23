"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Building2, type LucideIcon } from "lucide-react";

import { LIST_ROW, ListCard, RowChevron, SectionLink } from "@/components/list-card";
import { IconTile, SectionHead } from "@/components/gdg";
import { TEAMS, whoseTurn } from "@/components/pipeline/roles";
import { TEAM_ICON } from "@/components/pipeline/shared";
import { Skeleton } from "@/components/ui/skeleton";
import { useTimeAgo } from "@/lib/format";
import type { EventRequestSummary, PipelineTeam } from "@/lib/pipeline-types";

/**
 * A super admin's view of who has what, on the dashboard: each team's queue
 * and what waits on departments, each a link to that desk. Nothing here is in
 * "your move" yellow: these are other people's turns, and those people have
 * been told. The super admin's own work stays in the feature card.
 */
export function ClubPulse({
  requests,
  isPending,
}: {
  requests: EventRequestSummary[];
  isPending: boolean;
}) {
  const t = useTranslations("dashboard.club");
  const tt = useTranslations("pipeline.teams");
  const timeAgo = useTimeAgo();

  const rows = React.useMemo(() => {
    const teams = TEAMS.map((team) => {
      const waiting = requests.filter((r) => {
        const turn = whoseTurn(r);
        return turn?.kind === "teams" && turn.teams.includes(team);
      });
      const oldest = waiting
        .map((r) => r.task_states?.find((s) => s.team === team)?.opened_at)
        .filter((at): at is string => !!at)
        .sort()[0];
      return { key: team as PipelineTeam | "departments", icon: TEAM_ICON[team], count: waiting.length, oldest };
    });
    const departments = requests.filter((r) => whoseTurn(r)?.kind === "department").length;
    return [...teams, { key: "departments" as const, icon: Building2 as LucideIcon, count: departments, oldest: undefined }];
  }, [requests]);

  return (
    <section aria-labelledby="club-pulse">
      <SectionHead id="club-pulse" title={t("title")} action={<SectionLink href="/pipeline?view=club">{t("open")}</SectionLink>} />
      {isPending ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : (
        <ListCard>
          <ul className="@xl:grid @xl:grid-cols-2">
            {rows.map((row) => {
              const href = row.key === "departments" ? "/pipeline?view=club#club-departments" : `/pipeline?view=${row.key}`;
              const name = row.key === "departments" ? t("departments") : tt(row.key);
              return (
                <li key={row.key} className="last:*:border-b-0 @xl:[&:nth-last-child(2)>a]:border-b-0 @xl:odd:*:border-e">
                  <Link href={href} className={LIST_ROW}>
                    <IconTile tone={row.count ? "blue" : "neutral"} icon={row.icon} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <b className="truncate text-[15px] font-bold">{t("waitingOn", { name })}</b>
                      <span className="text-ink-2 truncate text-[13px]">
                        {row.count ? (row.oldest ? t("oldest", { ago: timeAgo(row.oldest) }) : t("count", { count: row.count })) : t("clear")}
                      </span>
                    </span>
                    {row.count ? <b className="tabular text-[20px] font-bold">{row.count}</b> : null}
                    <RowChevron />
                  </Link>
                </li>
              );
            })}
          </ul>
        </ListCard>
      )}
    </section>
  );
}
