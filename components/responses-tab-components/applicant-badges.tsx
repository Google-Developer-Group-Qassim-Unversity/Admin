"use client";

import * as React from "react";
import { Loader2, ShieldCheck, Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { SOFT } from "@/components/gdg";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ApplicantDepartment, SubmissionRecommendation } from "@/lib/api-types";
import { formatAdminDepartments } from "@/lib/recommendations";
import { cn } from "@/lib/utils";

/** Neutral pill flagging an applicant who is on the event semester's admin roster. */
export function AdminApplicantBadge({
  departments,
}: {
  departments: readonly ApplicantDepartment[];
}) {
  const t = useTranslations("recommendations");
  const tm = useTranslations("permissions.member");
  const locale = useLocale();
  const lines = formatAdminDepartments(departments, locale, (r) =>
    r === "leader" || r === "vp" || r === "member" ? tm(`roles.${r}`) : r,
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="outline" className="text-ink-2 gap-1 px-1.5 py-0 text-[11px] max-sm:text-xs font-bold">
          <ShieldCheck className="size-3" aria-hidden="true" />
          {t("adminBadge")}
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <div className="space-y-0.5 text-xs">
          {lines.length > 0 ? (
            lines.map((line, i) => (
              <p key={i}>
                <bdi>{line}</bdi>
              </p>
            ))
          ) : (
            <p>{t("superAdminLabel")}</p>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

/** Shows how many staff recommended this applicant, with recommender names and notes on hover. */
export function RecommendationBadge({
  recommendations,
}: {
  recommendations: readonly SubmissionRecommendation[];
}) {
  const t = useTranslations("recommendations");
  if (recommendations.length === 0) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] max-sm:text-xs leading-none font-bold",
            SOFT.yellow,
          )}
        >
          <Star className="size-3 fill-current" aria-hidden="true" />
          {recommendations.length > 1 ? (
            <span className="tabular">{recommendations.length}</span>
          ) : (
            <span>{t("recommendedBadge")}</span>
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <ul className="space-y-1.5 text-xs">
          {recommendations.map((rec) => (
            <li key={rec.id} className="space-y-0.5">
              <p className="font-bold">
                <bdi>{rec.recommended_by_name}</bdi>
              </p>
              {rec.note ? (
                <p className="opacity-90 break-words">
                  <bdi>{rec.note}</bdi>
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Quick star button for staff with `submissions.recommend` to add or remove
 * their own recommendation. Tracks pending state locally so toggling a row
 * never forces the parent table to rebuild column definitions.
 */
export function RecommendStarButton({
  isRecommendedByMe,
  applicantName,
  onClick,
}: {
  isRecommendedByMe: boolean;
  applicantName: string;
  onClick: () => void | Promise<void>;
}) {
  const t = useTranslations("recommendations");
  const [isPending, setIsPending] = React.useState(false);
  const label = isRecommendedByMe
    ? t("removeMyRecommendationAria", { name: applicantName })
    : t("recommendApplicantAria", { name: applicantName });

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isPending) return;
    setIsPending(true);
    try {
      await onClick();
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      disabled={isPending}
      aria-label={label}
      aria-pressed={isRecommendedByMe}
      title={label}
      onClick={(e) => void handleClick(e)}
      className={cn(
        "size-7 shrink-0",
        isRecommendedByMe ? "text-yellow-ink" : "text-ink-3 hover:text-foreground",
      )}
    >
      {isPending ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <Star className={cn("size-3.5", isRecommendedByMe && "fill-current")} />
      )}
    </Button>
  );
}
