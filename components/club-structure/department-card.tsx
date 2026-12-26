"use client";

import { EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { Chip } from "@/components/ui/chip";
import {
  DepartmentIcon,
  DepartmentTypeBadge,
    useDepartmentName,
} from "@/components/club-structure/shared";
import { MemberAvatar } from "@/components/member-avatar";
import { MemberDetailsTrigger } from "@/components/member-details";
import type { ClubDepartmentCard, ClubRoleKey } from "@/lib/club-structure-types";
import { FOCUS_INSIDE } from "@/components/ui/styles";
import { RowChevron } from "@/components/list-card";
import { cn } from "@/lib/utils";

/**
 * One department as a row: its own coloured tile, its name and
 * type, who holds its seats and how many members it has. Anywhere on it opens
 * the department; a person in it opens that person. On a phone the seats drop
 * under the name.
 */
export function DepartmentCard({
  department,
  roleName,
  onOpen,
  canEdit,
}: {
  department: ClubDepartmentCard;
  roleName: (key: ClubRoleKey) => string;
  onOpen: () => void;
  canEdit: boolean;
}) {
  const t = useTranslations("clubStructure");
  const name = useDepartmentName();
  return (
    <article
      className={cn(
        "group border-line has-[[data-open]:hover]:bg-surface-2 relative grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-3 border-b px-4 py-4 transition-colors last:border-b-0 sm:px-5 lg:grid-cols-[auto_minmax(0,1.1fr)_minmax(0,1.4fr)_auto] lg:items-center",
        !department.active && "opacity-75",
      )}
    >
      <DepartmentIcon {...department} />
      <div className="min-w-0 space-y-1.5">
        <h3 className="text-[16px] leading-snug font-bold wrap-anywhere" dir="auto">
          <button
            type="button"
            data-open
            aria-haspopup="dialog"
            aria-label={t(canEdit ? "manageDepartment" : "viewDepartment", { name: name(department) })}
            onClick={onOpen}
            className={cn(FOCUS_INSIDE, "cursor-pointer text-start underline-offset-4 after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring")}
          >
            {name(department)}
          </button>
        </h3>
        <div className="flex flex-wrap items-center gap-1.5">
          <DepartmentTypeBadge type={department.type} />
          {!department.active && <Chip>{t("archived")}</Chip>}
          {!department.show_in_leaderboard && (
            <Chip tone="outline" title={t("hiddenFromLeaderboardHint")}>
              <EyeOff aria-hidden="true" />
              {t("hiddenFromLeaderboard")}
            </Chip>
          )}
          <span className="text-ink-2 text-[13px] tabular">{t("memberCount", { count: department.member_count })}</span>
        </div>
      </div>
      <span className="self-center lg:col-start-4">
        <RowChevron />
      </span>
      <ul className="col-span-3 grid min-w-0 grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-1.5 ps-[52px] lg:col-span-1 lg:col-start-3 lg:row-start-1 lg:ps-0">
        {department.roles.map((seats) =>
          seats.holders.length ? (
            seats.holders.map((holder, index) => (
              <li key={`${seats.key}-${holder.id}`} className="contents">
                <span className={cn("text-ink-2 self-center text-[13px]", index > 0 && "invisible")}>{roleName(seats.key)}</span>
                <span className="min-w-0">
                  <MemberDetailsTrigger member={holder} className="relative z-1 flex w-fit max-w-full min-w-0 items-center gap-2 text-[14px]">
                    <MemberAvatar size="sm" name={holder.name} />
                    <bdi className="min-w-0 truncate font-medium underline-offset-2 group-hover/member:underline">
                      {holder.name}
                    </bdi>
                  </MemberDetailsTrigger>
                </span>
              </li>
            ))
          ) : (
            <li key={seats.key} className="contents">
              <span className="text-ink-2 text-[13px]">{roleName(seats.key)}</span>
              <span className="text-yellow-ink text-[13px] font-bold">{t("vacant")}</span>
            </li>
          ),
        )}
      </ul>
    </article>
  );
}
