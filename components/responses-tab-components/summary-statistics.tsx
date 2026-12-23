"use client";

import { useTranslations } from "next-intl";

import { INK, CellGrid } from "@/components/gdg";
import { cn } from "@/lib/utils";

interface SummaryStatisticsProps {
  total: number;
  accepted: number;
  pending: number;
  invited: number;
  acceptedNotInvited: number;
}

/**
 * Response counts as small tiles - 2-up on a phone (total spans the row),
 * one row of five on a wide screen. Each tile's dot says what state it
 * counts: green done (accepted), blue informational (emailed), yellow
 * waiting on an admin (not yet emailed, not yet accepted).
 */
export function SummaryStatistics({
  total,
  accepted,
  pending,
  invited,
  acceptedNotInvited,
}: SummaryStatisticsProps) {
  const t = useTranslations("responses.summary");

  const tiles: { key: string; label: string; value: number; ink: string; className?: string }[] = [
    { key: "total", label: t("tiles.total"), value: total, ink: "text-foreground", className: "col-span-2 sm:col-span-1" },
    { key: "accepted", label: t("tiles.accepted"), value: accepted, ink: INK.green },
    { key: "emailed", label: t("tiles.emailed"), value: invited, ink: INK.blue },
    { key: "notEmailed", label: t("tiles.notEmailed"), value: acceptedNotInvited, ink: acceptedNotInvited ? INK.yellow : "text-ink-2" },
    { key: "pending", label: t("tiles.pending"), value: pending, ink: pending ? INK.yellow : "text-ink-2" },
  ];

  return (
    <section aria-label={t("title")} className="mb-5 sm:mb-6">
      <h3 className="sr-only">{t("title")}</h3>
      {/* Phones: one line, each count in the colour of the state it counts, so the list comes first. */}
      <p className="text-ink-2 flex flex-wrap gap-x-1.5 gap-y-0.5 text-[13px] sm:hidden">
        {tiles.map((tile, i) => (
          <span key={tile.key} className="whitespace-nowrap">
            <b className={cn("tabular font-bold", tile.ink)}>{tile.value}</b> {tile.label}
            {i < tiles.length - 1 ? <span aria-hidden="true"> ·</span> : null}
          </span>
        ))}
      </p>
      {/* Wider: one card split into cells. */}
      <CellGrid className="hidden sm:grid sm:grid-cols-3 lg:grid-cols-5">
        <dl className="contents">
          {tiles.map((tile) => (
            <div key={tile.key} className={cn("bg-card flex flex-col-reverse gap-1.5 px-4 py-3.5", tile.className)}>
              <dt className="text-ink-2 truncate text-[12.5px] font-medium">{tile.label}</dt>
              <dd className={cn("tabular text-[21px] leading-none font-bold", tile.ink)}>{tile.value}</dd>
            </div>
          ))}
        </dl>
      </CellGrid>
    </section>
  );
}
