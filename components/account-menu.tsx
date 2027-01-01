"use client";

import * as React from "react";
import Link from "next/link";
import { useClerk, useUser } from "@clerk/nextjs";
import { useLocale, useTranslations } from "next-intl";
import { BadgeCheck, Building2, ChevronDown, Crown, Globe, KeyRound, LogIn, LogOut, UserCog } from "lucide-react";

import { IconTile } from "@/components/gdg";
import { MemberAvatar } from "@/components/member-avatar";
import { SuperAdminSeal } from "@/components/pipeline/roles";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { FOCUS } from "@/components/ui/styles";
import { useAccess } from "@/hooks/use-access";
import { useMyAccess, usePermissionLabel } from "@/hooks/use-permissions";
import { useProjectsEnabled } from "@/hooks/use-project-gallery";
import { PERM_GROUPS, type AccessDepartment, type Perm, type PermGroup } from "@/lib/access";
import { config } from "@/lib/config";
import { DEPARTMENT_ICON_COMPONENTS } from "@/lib/department-icons";
import { useListFormat } from "@/lib/format";
import type { MemberAccess } from "@/lib/permissions-types";
import { cn } from "@/lib/utils";

/** Leader before VP before member: the role a person is best known by. */
const ROLE_RANK: Record<string, number> = { leader: 0, vp: 1, member: 2 };

function topRole(roles: string[]) {
  return [...roles].sort((a, b) => (ROLE_RANK[a] ?? 9) - (ROLE_RANK[b] ?? 9))[0];
}

/** The department a person is best known by comes first: where they lead, then where they are VP, then any. */
function byRole(departments: AccessDepartment[]) {
  return [...departments].sort((a, b) => (ROLE_RANK[topRole(a.roles)] ?? 9) - (ROLE_RANK[topRole(b.roles)] ?? 9));
}

/**
 * Your account, in one menu on the top bar: who you are, your departments and
 * role, what you can do, the club's website, the account itself and signing out.
 */
export function AccountMenu() {
  const { isLoaded, isSignedIn, user } = useUser();
  const { openUserProfile, signOut } = useClerk();
  const t = useTranslations("account");
  const tr = useTranslations("permissions.member.roles");
  const ts = useTranslations("roles");
  const locale = useLocale();
  const { access } = useAccess();
  const [accessOpen, setAccessOpen] = React.useState(false);
  const trigger = React.useRef<HTMLButtonElement>(null);

  if (!isLoaded) return <Skeleton className="size-10 rounded-full" />;

  // The middleware normally gets here first.
  if (!isSignedIn) {
    return (
      <Button variant="outline" size="sm" asChild>
        <Link href="/sign-in">
          <LogIn />
          {t("logIn")}
        </Link>
      </Button>
    );
  }

  const departments = access?.is_staff ? byRole(access.departments) : [];
  const primary = departments[0];
  const superAdmin = access?.is_super_admin === true;
  const departmentName = (d: AccessDepartment) => (locale === "ar" ? d.ar_name : d.name);
  const role = superAdmin ? ts("superAdmin") : primary ? tr(topRole(primary.roles)) : null;
  const more = departments.length - 1;
  const name = user.fullName;
  const email = user.primaryEmailAddress?.emailAddress;
  const avatar = user.hasImage ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={user.imageUrl} alt="" className="size-10 shrink-0 rounded-full object-cover" />
  ) : (
    <MemberAvatar name={name || email || "GDG"} />
  );

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          ref={trigger}
          aria-label={[t("open"), primary ? departmentName(primary) : null, role].filter(Boolean).join("، ")}
          className={cn(
            FOCUS,
            "group hover:bg-surface-2 aria-expanded:bg-surface-2 flex h-12 min-w-0 shrink cursor-pointer items-center gap-2.5 rounded-full p-1 transition-colors xl:pe-3",
          )}
        >
          {avatar}
          {role ? (
            <span className="hidden min-w-0 flex-col text-start leading-tight xl:flex">
              <bdi className="max-w-44 truncate text-sm font-bold">{primary ? departmentName(primary) : role}</bdi>
              {primary ? (
                <span className="text-ink-3 truncate text-[13px] font-medium">
                  {role}
                  {more > 0 ? ` · ${ts("badge.more", { count: more })}` : ""}
                </span>
              ) : null}
            </span>
          ) : null}
          <ChevronDown className="text-ink-3 group-hover:text-foreground hidden size-4 shrink-0 xl:block" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" collisionPadding={12} className="w-76">
          <div className="flex flex-col gap-3 px-3 pt-2.5 pb-3">
            <div className="min-w-0">
              {name ? <span className="block truncate text-[17px] leading-6 font-extrabold"><bdi>{name}</bdi></span> : null}
              {email ? (
                <span className="text-ink-3 block truncate text-[13px] font-medium">
                  <bdi dir="ltr">{email}</bdi>
                </span>
              ) : null}
            </div>
            {superAdmin || departments.length ? (
              <ul className="flex flex-col gap-1.5 text-[15px]">
                {superAdmin ? (
                  <li>
                    <SuperAdminSeal />
                  </li>
                ) : null}
                {departments.map((d) => (
                  <li key={d.id} className="flex items-center gap-2">
                    <bdi className="min-w-0 flex-1 truncate font-bold">{departmentName(d)}</bdi>
                    <Chip size="sm">{tr(topRole(d.roles))}</Chip>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <DropdownMenuSeparator />
          {access?.is_staff ? (
            <DropdownMenuItem onSelect={() => setAccessOpen(true)}>
              <KeyRound />
              {ts("access.title")}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={() => openUserProfile()}>
            <UserCog />
            {t("manage")}
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <a href={config.memberAppUrl}>
              <Globe />
              {t("website")}
            </a>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void signOut()}>
            <LogOut className="rtl:-scale-x-100" />
            {t("signOut")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {access?.is_staff ? (
        <Sheet open={accessOpen} onOpenChange={setAccessOpen}>
          <SheetContent
            className="gap-0"
            // It opens from the menu, which is gone by the time it closes.
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              trigger.current?.focus({ preventScroll: true });
            }}
          >
            <AccessPanel
              superAdmin={superAdmin}
              departments={departments}
              semester={access.semester?.name ?? null}
              onNavigate={() => setAccessOpen(false)}
            />
          </SheetContent>
        </Sheet>
      ) : null}
    </>
  );
}

/** What you can do and where each permission comes from: the same answer the backend checks against. */
function AccessPanel({
  superAdmin,
  departments,
  semester,
  onNavigate,
}: {
  superAdmin: boolean;
  departments: AccessDepartment[];
  semester: string | null;
  onNavigate: () => void;
}) {
  const t = useTranslations("roles");
  const tr = useTranslations("permissions.member.roles");
  const tg = useTranslations("permissions.member.groups");
  const locale = useLocale();
  const { canOpen, access } = useAccess();
  const mine = useMyAccess(true);
  const label = usePermissionLabel();
  const name = (d: { name: string; ar_name: string }) => (locale === "ar" ? d.ar_name : d.name);

  return (
    <>
      <SheetHeader className="border-line border-b px-6 py-5 pe-16">
        <SheetTitle>{t("access.title")}</SheetTitle>
        <SheetDescription className={semester ? undefined : "sr-only"}>
          {semester ? t("access.semester", { semester }) : t("access.title")}
        </SheetDescription>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-6 py-5">
        {superAdmin ? (
          <section className="bg-surface-2 flex flex-col gap-1.5 rounded-lg px-3.5 py-3">
            <p className="flex items-center gap-2 text-[14px] font-bold">
              <Crown className="size-4 shrink-0" aria-hidden="true" />
              {t("access.superAdminTitle")}
            </p>
            <p className="text-ink-2 text-[13px] leading-relaxed text-pretty">{t("access.superAdminBody")}</p>
          </section>
        ) : null}

        <section aria-labelledby="access-departments" className="flex flex-col gap-2">
          <h3 id="access-departments" className="text-ink-2 text-[12.5px] font-bold">
            {t("access.departments")}
          </h3>
          {departments.length ? (
            <ul className="flex flex-col">
              {departments.map((d) => {
                const detail = mine.data?.departments.find((x) => x.department_id === d.id);
                const Icon = (detail && DEPARTMENT_ICON_COMPONENTS[detail.icon]) || Building2;
                return (
                  <li key={d.id} className="border-line flex min-h-12 items-center gap-3 border-b py-2 last:border-b-0">
                    <IconTile tone="neutral" icon={Icon} size="sm" />
                    <bdi className="min-w-0 flex-1 truncate text-[14.5px] font-bold">{name(d)}</bdi>
                    <span className="flex shrink-0 gap-1">
                      {[...d.roles].sort((a, b) => (ROLE_RANK[a] ?? 9) - (ROLE_RANK[b] ?? 9)).map((role) => (
                        <Chip key={role} size="sm">
                          {tr(role)}
                        </Chip>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-ink-2 text-[13px]">{t("access.noDepartments")}</p>
          )}
        </section>

        <section aria-labelledby="access-permissions" className="flex flex-col gap-2">
          <h3 id="access-permissions" className="text-ink-2 text-[12.5px] font-bold">
            {superAdmin ? t("access.ownPermissions") : t("access.permissions")}
          </h3>
          {superAdmin ? <p className="text-ink-2 -mt-1 text-[12.5px] text-pretty">{t("access.ownPermissionsHint")}</p> : null}
          {mine.isPending ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-5 w-3/5" />
            </div>
          ) : mine.error || !mine.data ? (
            <p className="text-red-ink text-[13px] font-medium">{t("access.failed")}</p>
          ) : (
            <PermissionGroups data={mine.data} label={label} groupName={(g) => tg(g)} departmentName={name} />
          )}
        </section>
      </div>

      {superAdmin && canOpen("/permissions") ? (
        <SheetFooter>
          <Button variant="outline" asChild>
            <Link href={access?.member_id ? `/permissions?tab=member&member=${access.member_id}` : "/permissions"} onClick={onNavigate}>
              <KeyRound />
              {t("access.manage")}
            </Link>
          </Button>
        </SheetFooter>
      ) : null}
    </>
  );
}

/**
 * The permissions the person holds through their roster, by group. A
 * department-scoped one names the departments it applies to; the staff basics
 * say they come with being on staff.
 */
function PermissionGroups({
  data,
  label,
  groupName,
  departmentName,
}: {
  data: MemberAccess;
  label: (perm: Perm) => string;
  groupName: (group: PermGroup) => string;
  departmentName: (d: { name: string; ar_name: string }) => string;
}) {
  const t = useTranslations("roles.access");
  const list = useListFormat();
  const projects = useProjectsEnabled();
  const where = new Map<Perm, string[]>();
  for (const perm of data.basics) where.set(perm, []);
  for (const d of data.departments) {
    for (const held of d.permissions) where.set(held.permission, [...(where.get(held.permission) ?? []), departmentName(d)]);
  }
  const several = data.departments.length > 1;
  const groups = (Object.keys(PERM_GROUPS) as PermGroup[])
    .map((group) => ({ group, perms: (PERM_GROUPS[group] as readonly Perm[]).filter((p) => where.has(p)) }))
    .filter((g) => g.perms.length && (projects || g.group !== "projects"));

  if (!groups.length) return <p className="text-ink-2 text-[13px]">{t("none")}</p>;

  return (
    <div className="flex flex-col gap-3">
      {groups.map(({ group, perms }) => (
        <div key={group} className="flex flex-col">
          <span className="border-line border-b pb-1 text-[13px] font-bold">{groupName(group)}</span>
          <ul className="flex flex-col">
            {perms.map((perm) => {
              const departments = where.get(perm) ?? [];
              return (
                <li key={perm} className="flex min-h-9 items-center gap-2 py-1 text-[13.5px]">
                  <BadgeCheck className="text-green-ink size-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1">{label(perm)}</span>
                  {departments.length ? (
                    several ? (
                      <bdi className="text-ink-2 shrink-0 truncate text-[12px] font-medium">{list(departments)}</bdi>
                    ) : null
                  ) : (
                    <span className="text-ink-3 shrink-0 text-[12px] font-medium">{t("basics")}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
