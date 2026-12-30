"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Building2, Copy, Plus } from "lucide-react";
import { toast } from "sonner";
import { AccessDenied } from "@/components/ui/access-denied";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { Stats } from "@/components/stats";
import { Card } from "@/components/ui/card";
import { ConfirmChange } from "@/components/confirm-change";
import { Page, PageHeader } from "@/components/page-header";
import { IconTile } from "@/components/gdg";
import { DepartmentCard } from "@/components/club-structure/department-card";
import { OwnDepartment } from "@/components/club-structure/own-department";
import { DepartmentDrawer } from "@/components/club-structure/department-drawer";
import {
  ClubLoading,
  ClubRefresh,
  QueryError,
  useDepartmentName,
  useRoleName,
} from "@/components/club-structure/shared";
import { useClubError } from "@/components/club-structure/use-club-error";
import { useClubMutation, useClubOverview } from "@/hooks/use-club-structure";
import { useAccess } from "@/hooks/use-access";
import { useSemesters } from "@/hooks/use-semesters";
import { focusNext } from "@/lib/focus-window";
import { useFormatters } from "@/lib/format";
import type { Semester } from "@/lib/api-types";
import type { ClubOverview } from "@/lib/club-structure-types";
import { normalizeArabic } from "@/lib/search-utils";
import { FilterBar } from "@/components/filter-bar";

export function ClubStructureContent() {
  return (
    <Suspense fallback={<ClubLoading overview />}>
      <ClubStructureOverview />
    </Suspense>
  );
}

/** Start an empty semester from another semester's departments and roster. */
function CopyStructure({ overview, semesters }: { overview: ClubOverview; semesters: Semester[] }) {
  const t = useTranslations("clubStructure");
  const describeError = useClubError();
  const target = overview.semester;
  // Default to the semester that came right before this one.
  const sources = semesters.filter((semester) => semester.id !== target.id);
  const previous = sources.find((semester) => semester.start_date < target.start_date) ?? sources[0];
  const [sourceId, setSourceId] = useState<string | undefined>(previous?.id);
  const [confirming, setConfirming] = useState(false);
  const copy = useClubMutation((api, source: string) => api.copyFrom(target.id, source));
  const source = sources.find((semester) => semester.id === sourceId);
  if (!sources.length) return null;

  async function run() {
    if (!source) return;
    try {
      const result = await copy.mutateAsync(source.id);
      setConfirming(false);
      toast.success(t("structureCopied", { count: result.copied, source: source.name }));
    } catch {
      /* Keep the confirmation open. */
    }
  }

  return (
    <section
      className="bg-yellow-soft text-yellow-ink space-y-3 rounded-xl p-4 sm:p-5"
      aria-labelledby="club-copy"
    >
      <div className="flex items-start gap-3">
        <IconTile tone="yellow" icon={Copy} size="sm" />
        <div>
          <h2 id="club-copy" className="text-foreground text-base font-bold">
            {t("copyTitle", { semester: target.name })}
          </h2>
          <p className="mt-1 text-sm">{t("copyHint")}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={sourceId} onValueChange={setSourceId}>
          <SelectTrigger className="w-full min-w-0 sm:w-80" aria-label={t("copySource")}>
            <SelectValue placeholder={t("copySource")} />
          </SelectTrigger>
          <SelectContent>
            {sources.map((semester) => (
              <SelectItem key={semester.id} value={semester.id}>
                {semester.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="default"
          disabled={!source || copy.isPending}
          onClick={() => {
            copy.reset();
            setConfirming(true);
          }}
        >
          <Copy className="size-4" aria-hidden="true" />
          {t("copyAction")}
        </Button>
      </div>
      {confirming && source && (
        <ConfirmChange
          title={t("copyConfirm", { source: source.name, target: target.name })}
          description={t("copyHint")}
          action={t("copyAction")}
          pending={copy.isPending}
          error={describeError(copy.error, true)}
          onConfirm={() => void run()}
          onClose={() => {
            setConfirming(false);
            copy.reset();
          }}
        />
      )}
    </section>
  );
}

const ADD_DEPARTMENT = "add-department";

/** Bring a department the club already has into this semester, or start a new one. */
function AddDepartment({ overview }: { overview: ClubOverview }) {
  const t = useTranslations("clubStructure");
  const name = useDepartmentName();
  const describeError = useClubError();
  const add = useClubMutation((api, id: number) => api.addToSemester(overview.semester.id, id));
  const create = `/club-structure/create?semester=${overview.semester.id}`;

  if (!overview.available_departments.length) {
    return (
      <Button asChild>
        <Link id={ADD_DEPARTMENT} href={create}>
          <Plus />
          {t("newDepartment")}
        </Link>
      </Button>
    );
  }

  async function bringIn(id: number) {
    try {
      await add.mutateAsync(id);
      toast.success(t("addedToSemester", { semester: overview.semester.name }));
    } catch (error) {
      toast.error(describeError(error as Error, true));
    }
    // It was off while the department came in, so the keyboard fell from it.
    focusNext(() => document.getElementById(ADD_DEPARTMENT));
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button id={ADD_DEPARTMENT} loading={add.isPending}>
          <Plus />
          {t("addDepartmentToSemester")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-w-72">
        <DropdownMenuItem asChild>
          <Link href={create}>
            <Building2 />
            {t("newDepartment")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{t("fromBefore")}</DropdownMenuLabel>
        {overview.available_departments.map((department) => (
          <DropdownMenuItem key={department.id} onSelect={() => void bringIn(department.id)}>
            <bdi>{name(department)}</bdi>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ClubStructureOverview() {
  const t = useTranslations("clubStructure");
  const denied = useTranslations("accessDenied");
  const fmt = useFormatters();
  const { access, can, isLoading } = useAccess();
  const canEdit = can("club_structure.manage");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // No ?semester= means the current semester, which the API picks.
  const requestedSemester = searchParams.get("semester") ?? undefined;
  const requestedId = Number(searchParams.get("department"));
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(
    Number.isSafeInteger(requestedId) && requestedId > 0 ? requestedId : null,
  );
  const overview = useClubOverview(requestedSemester);
  const semesters = useSemesters();
  const roleName = useRoleName(overview.data?.roles ?? []);

  const departments = useMemo(
    () =>
      [...(overview.data?.departments ?? [])].sort(
        // The club leadership first, then by id - the order departments were created in.
        (a, b) => Number(b.is_club_leadership) - Number(a.is_club_leadership) || a.id - b.id,
      ),
    [overview.data],
  );

  if (isLoading) return <ClubLoading overview />;
  if (!can("club_structure.view"))
    return <AccessDenied title={denied("fallbackTitle")} description={denied("fallbackDescription")} />;

  const semester = overview.data?.semester;
  // Leaders manage their own department's people; `club_structure.manage` covers every department.
  const canEditRoster = (id: number) => canEdit || can("club_structure.manage_roster", id);
  // One card on top: the department they manage, else the first they belong to.
  const mine = departments.filter((department) => access?.departments.some((d) => d.id === department.id));
  const own = mine.find((department) => can("club_structure.manage_roster", department.id)) ?? mine[0];
  const visible = departments.filter((department) =>
    normalizeArabic(
      `${department.name} ${department.ar_name} ${department.semester_name ?? ""} ${department.semester_ar_name ?? ""}`,
    ).includes(normalizeArabic(search.trim())),
  );
  const selectSemester = (id: string) => {
    setSelectedId(null);
    router.replace(`${pathname}?semester=${id}`);
  };

  return (
    <Page>
      <PageHeader
        title={t("title")}
        description={
          <div className="flex items-center gap-2">
            <Select value={semester?.id} onValueChange={selectSemester} disabled={!semesters.data}>
              <SelectTrigger className="min-w-0 flex-1 sm:w-64 sm:flex-none" aria-label={t("semester")}>
                <SelectValue placeholder={t("semester")} />
              </SelectTrigger>
              <SelectContent>
                {(semesters.data ?? []).map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                    {item.is_current ? ` · ${t("current")}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <ClubRefresh />
          </div>
        }
      >
        {canEdit && overview.data ? <AddDepartment overview={overview.data} /> : null}
      </PageHeader>
      {overview.error && (
        <QueryError error={overview.error} stale={!!overview.data} retry={() => void overview.refetch()} />
      )}
      {!overview.data && !overview.error && <ClubLoading overview />}
      {overview.data && semester && (
        <>
          {own ? (
            <OwnDepartment
              department={own}
              semester={semester}
              roleName={roleName}
              canAdd={canEditRoster(own.id)}
              onOpen={() => {
                setAdding(false);
                setSelectedId(own.id);
              }}
              onAdd={() => {
                setAdding(true);
                setSelectedId(own.id);
              }}
            />
          ) : null}
          <Stats
            items={[
              { key: "departments", tone: "blue", label: t("semesterDepartments", { semester: semester.name }), value: fmt.number(departments.length) },
              { key: "active", tone: "green", label: t("active"), value: fmt.number(departments.filter((department) => department.active).length) },
              { key: "members", tone: "yellow", label: t("totalMembers"), value: fmt.number(overview.data.total_members) },
            ]}
          />
          {canEdit && overview.data.total_members === 0 && semesters.data && (
            <CopyStructure key={semester.id} overview={overview.data} semesters={semesters.data} />
          )}
          <Card aria-label={t("departments")} flush>
            <FilterBar inCard search={search} onSearchChange={setSearch} searchPlaceholder={t("searchDepartments")} />
            {visible.length ? (
              <div className="flex flex-col">
                {visible.map((department) => (
                  <DepartmentCard
                    key={department.id}
                    department={department}
                    roleName={roleName}
                    canEdit={canEditRoster(department.id)}
                    onOpen={() => {
                      setAdding(false);
                      setSelectedId(department.id);
                    }}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                size={search.trim() ? "line" : "page"}
                action={
                  search.trim() ? (
                    <Button variant="outline" size="sm" onClick={() => setSearch("")}>
                      {t("clearSearch")}
                    </Button>
                  ) : undefined
                }
              >
                {search.trim() ? t("noDepartmentsFound") : t("noSemesterDepartments", { semester: semester.name })}
              </EmptyState>
            )}
          </Card>
          {selectedId !== null && (
            <DepartmentDrawer
              key={`${semester.id}-${selectedId}-${adding}`}
              id={selectedId}
              semester={semester}
              card={departments.find((department) => department.id === selectedId)}
              roles={overview.data.roles}
              canEdit={canEdit}
              canEditRoster={canEditRoster(selectedId)}
              adding={adding}
              onClose={() => setSelectedId(null)}
            />
          )}
        </>
      )}
    </Page>
  );
}
