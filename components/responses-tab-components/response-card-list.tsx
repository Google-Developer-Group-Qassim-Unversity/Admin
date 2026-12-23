"use client";

import type { Table as TanStackTable } from "@tanstack/react-table";
import { useFormatter, useTranslations } from "next-intl";

import { Checkbox } from "@/components/ui/checkbox";
import { MemberDetailsTrigger } from "@/components/member-details";
import { SOFT } from "@/components/najdi";
import {
  AdminApplicantBadge,
  RecommendationBadge,
  RecommendStarButton,
} from "@/components/responses-tab-components/applicant-badges";
import { isRecommendedByMember } from "@/lib/recommendations";
import type { RecommendationColumnActions, TableRowData } from "@/lib/responses-utils";
import { cn } from "@/lib/utils";

interface ResponseCardListProps {
  table: TanStackTable<TableRowData>;
  questionKeys: string[];
  emptyLabel: string;
  recommendationActions?: RecommendationColumnActions;
}

/**
 * The responses table as a list of cards, for phones. Shares the table
 * instance with the desktop view, so selection, filtering, sorting and paging
 * are the same state - tapping a card's header toggles its row selection.
 */
export function ResponseCardList({
  table,
  questionKeys,
  emptyLabel,
  recommendationActions,
}: ResponseCardListProps) {
  const t = useTranslations("responses");
  const tt = useTranslations("responsesTable");
  const tp = useTranslations("responsesPage.filters");
  const tr = useTranslations("recommendations");
  const format = useFormatter();
  const rows = table.getRowModel().rows;

  if (rows.length === 0) {
    return (
      <div className="border-adobe text-ink-2 rounded-xl border border-dashed p-8 text-center text-sm">
        {emptyLabel}
      </div>
    );
  }

  const allPageSelected = table.getIsAllPageRowsSelected();
  const somePageSelected = table.getIsSomePageRowsSelected();

  return (
    <div className="flex flex-col">
      <label className="border-foreground text-ink-2 flex min-h-12 cursor-pointer items-center gap-3 border-b px-1 text-sm font-bold">
        <Checkbox
          className="size-5"
          checked={allPageSelected || (somePageSelected && "indeterminate")}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        />
        {t("selectPage")}
      </label>

      <ul className="flex flex-col">
        {rows.map((row) => {
          const data = row.original;
          const selected = row.getIsSelected();
          const submitted = new Date(data.submitted_at);
          const answers = questionKeys
            .filter((key) => table.getColumn(key)?.getIsVisible() !== false)
            .map((key) => ({ key, value: data[key] }))
            .filter(({ value }) => value !== null && value !== undefined && value !== "");

          return (
            <li
              key={row.id}
              className={cn(
                "border-rule border-b transition-colors",
                selected && "bg-door-ochre-soft"
              )}
            >
              <label className="flex cursor-pointer items-start gap-3 px-1 py-3">
                <Checkbox
                  className="mt-0.5 size-5"
                  checked={selected}
                  onCheckedChange={(value) => row.toggleSelected(!!value)}
                  aria-label={tt("selectRow")}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-bold">
                        <bdi>
                          <MemberDetailsTrigger member={{ id: data.member_id, name: String(data.name) }} />
                        </bdi>
                      </p>
                      <p className="truncate text-[13px] text-ink-2">
                        <span dir="ltr">{data.email}</span>
                      </p>
                    </div>
                    {recommendationActions?.canRecommend && (
                      <RecommendStarButton
                        isRecommendedByMe={isRecommendedByMember(
                          data.recommendations,
                          recommendationActions.currentMemberId,
                        )}
                        isPending={recommendationActions.pendingMemberId === data.member_id}
                        applicantName={String(data.name)}
                        onClick={() => {
                          const member = { id: data.member_id, name: String(data.name) };
                          if (
                            isRecommendedByMember(
                              data.recommendations,
                              recommendationActions.currentMemberId,
                            )
                          ) {
                            recommendationActions.onRemoveRecommendation(member);
                          } else {
                            recommendationActions.onRequestRecommend(member);
                          }
                        }}
                      />
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-sm px-2 py-1 text-xs leading-none font-bold",
                        data.is_accepted ? SOFT.green : SOFT.ochre
                      )}
                    >
                      {data.is_accepted ? tt("accepted") : tp("notAccepted")}
                    </span>
                    {data.is_invited ? (
                      <span
                        className={cn(
                          "inline-flex items-center rounded-sm px-2 py-1 text-xs leading-none font-bold",
                          SOFT.indigo
                        )}
                      >
                        {tt("emailed")}
                      </span>
                    ) : null}
                    {data.is_admin && (
                      <AdminApplicantBadge departments={data.admin_departments} />
                    )}
                    <RecommendationBadge recommendations={data.recommendations} />
                    {!Number.isNaN(submitted.getTime()) && (
                      <time
                        dateTime={submitted.toISOString()}
                        className="tabular ms-auto text-xs text-ink-2"
                      >
                        {format.dateTime(submitted, {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </time>
                    )}
                  </div>
                  {data.recommendations.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-ink-2">
                      {data.recommendations.map((rec) => (
                        <li key={rec.id} className="break-words">
                          <span className="font-bold text-foreground">
                            {tr("recommendedByShort", { name: rec.recommended_by_name })}
                          </span>
                          {rec.note ? (
                            <>
                              {" · "}
                              <bdi>{rec.note}</bdi>
                            </>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </label>

              {answers.length > 0 && (
                <details className="group ps-8">
                  <summary className="text-door-indigo-ink flex min-h-11 cursor-pointer list-none items-center gap-2 px-1 text-[13px] font-bold [&::-webkit-details-marker]:hidden">
                    {t("answers")}
                    <span className="tabular text-xs">({answers.length})</span>
                  </summary>
                  <dl className="space-y-2 px-1 pb-3">
                    {answers.map(({ key, value }) => (
                      <div key={key}>
                        <dt className="text-xs text-ink-2" dir="auto">
                          {key}
                        </dt>
                        <dd className="text-sm break-words whitespace-pre-wrap" dir="auto">
                          {String(value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
