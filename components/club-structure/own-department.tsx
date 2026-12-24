"use client";

import { useTranslations } from "next-intl";
import { UserPlus } from "lucide-react";

import { MemberAvatar, useDepartmentName } from "@/components/club-structure/shared";
import { FloodCard } from "@/components/flood-card";
import { MemberDetailsTrigger } from "@/components/member-details";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useClubRoster } from "@/hooks/use-club-structure";
import type { ClubDepartmentCard, ClubRoleKey, ClubSemester } from "@/lib/club-structure-types";
import { cn } from "@/lib/utils";

/** Names that fit before the rest become a number. */
const SHOWN = 14;

/** The reader's own department at the top of the page: its leader and deputies, its people, and the way to add one. */
export function OwnDepartment({
  department,
  semester,
  roleName,
  canAdd,
  onOpen,
  onAdd,
}: {
  department: ClubDepartmentCard;
  semester: ClubSemester;
  roleName: (key: ClubRoleKey) => string;
  canAdd: boolean;
  onOpen: () => void;
  onAdd: () => void;
}) {
  const t = useTranslations("clubStructure");
  const name = useDepartmentName();
  const roster = useClubRoster(department.id, semester.id);
  const officers = department.roles.flatMap((seats) => seats.holders.map((holder) => ({ ...holder, role: seats.key })));
  const vacant = department.roles.filter((seats) => !seats.holders.length);
  const members = (roster.data ?? []).filter((entry) => !officers.some((officer) => officer.id === entry.member.id));
  const shown = members.slice(0, SHOWN);
  const chip = "inline-flex min-h-10 max-w-full items-center gap-2 rounded-full py-1 ps-1.5 pe-4 text-[15px] font-bold";

  return (
    <FloodCard tone="yellow" aria-labelledby="own-department" className="flex flex-col gap-5 p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 id="own-department" className="text-[24px] leading-tight font-black text-balance sm:text-[30px]">
            <bdi>{name(department)}</bdi>
          </h2>
          <p className="text-ink-2 mt-1 text-[16px] font-medium">{t("memberCount", { count: department.member_count })}</p>
        </div>
        <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:flex-1">
          {canAdd ? (
            <Button size="lg" onClick={onAdd}>
              <UserPlus />
              {t("addMember")}
            </Button>
          ) : null}
          <Button size="lg" variant="outline" onClick={onOpen}>
            {t("openOwn")}
          </Button>
        </div>
      </div>
      <ul className="flex flex-wrap gap-2">
        {officers.map((officer) => (
          <li key={`${officer.role}-${officer.id}`} className="max-w-full">
            <MemberDetailsTrigger member={officer} className={cn(chip, "bg-primary text-primary-foreground")}>
              <MemberAvatar small name={officer.name} className="bg-primary-foreground/20 text-primary-foreground" />
              <bdi className="min-w-0 truncate">{officer.name}</bdi>
              <span className="shrink-0 font-medium opacity-80">{roleName(officer.role)}</span>
            </MemberDetailsTrigger>
          </li>
        ))}
        {vacant.map((seats) => (
          <li key={seats.key} className={cn(chip, "border-foreground/40 border border-dashed ps-4")}>
            {roleName(seats.key)} <span className="font-medium">{t("vacant")}</span>
          </li>
        ))}
        {roster.isPending
          ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-32 rounded-full" />)
          : shown.map(({ member }) => (
              <li key={member.id} className="max-w-full">
                <MemberDetailsTrigger member={member} className={cn(chip, "bg-surface-2")}>
                  <MemberAvatar small name={member.name} />
                  <bdi className="min-w-0 truncate">{member.name}</bdi>
                </MemberDetailsTrigger>
              </li>
            ))}
        {members.length > SHOWN ? (
          <li>
            <button type="button" onClick={onOpen} className={cn(chip, "bg-surface-2 focus-visible:outline-ring ps-4 outline-none focus-visible:outline-2")}>
              {t("moreMembers", { count: members.length - SHOWN })}
            </button>
          </li>
        ) : null}
      </ul>
    </FloodCard>
  );
}
