"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { Lock } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { useAssignments, usePermissionCatalogue, useSetDepartment, useSetShared } from "@/hooks/use-permissions";
import { DEPARTMENT_SCOPED, PERM_GROUPS, STAFF_BASICS, type Perm, type PermGroup } from "@/lib/access";
import type { CataloguePermission } from "@/lib/permissions-types";
import { cn } from "@/lib/utils";
import { isolate } from "@/lib/format";

/** "all" edits the shared permissions; a number edits that department's extras. */
type Target = "all" | number;

/**
 * Super admins: what leaders and VPs can do. One list, viewed either for every
 * department (the shared permissions) or for one department, where the shared
 * ones show as already on and only the department's extras can be ticked.
 */
export function LeadersPanel() {
  const t = useTranslations("permissions.leaders");
  const locale = useLocale();
  const assignments = useAssignments(true);
  const catalogue = usePermissionCatalogue();
  const [target, setTarget] = React.useState<Target>("all");

  if (!assignments.data || !catalogue.data) return <Skeleton className="h-60 w-full" />;

  const shared = new Set(assignments.data.shared.filter((p) => !STAFF_BASICS.has(p)));
  const departments = assignments.data.departments;
  const extras = (permissions: Perm[]) => permissions.filter((p) => !shared.has(p) && !STAFF_BASICS.has(p));
  const department = target === "all" ? null : departments.find((d) => d.department_id === target);
  const name = (d: { name: string; ar_name: string }) => (locale === "ar" ? d.ar_name : d.name);

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h2 className="text-[20px] font-black">{t("title")}</h2>
        <p className="text-ink-2 mt-1 max-w-[70ch] text-[15px]">{t("hint")}</p>
      </div>

      <Select value={String(target)} onValueChange={(value) => setTarget(value === "all" ? "all" : Number(value))}>
        <SelectTrigger aria-label={t("pickTarget")} className="w-full sm:w-80">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("everyDepartment")}</SelectItem>
          {departments.map((d) => (
            <SelectItem key={d.department_id} value={String(d.department_id)}>
              {name(d)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <p className="bg-blue-soft text-blue-ink rounded-lg px-3.5 py-3 text-sm font-medium">
        {department
          ? t("departmentSummary", {
              department: name(department),
              shared: shared.size,
              extra: extras(department.permissions).length,
            })
          : t("sharedSummary", { count: shared.size })}
      </p>

      <PermissionChecklist
        key={`${target}-${department ? extras(department.permissions).join(",") : [...shared].join(",")}`}
        catalogue={catalogue.data}
        initial={department ? extras(department.permissions) : [...shared]}
        inherited={department ? shared : new Set()}
        departmentId={department?.department_id ?? null}
        departmentName={department ? name(department) : null}
      />
    </section>
  );
}

function PermissionChecklist({
  catalogue,
  initial,
  inherited,
  departmentId,
  departmentName,
}: {
  catalogue: CataloguePermission[];
  /** What this view holds itself: the shared set, or the department's extras. */
  initial: Perm[];
  /** On already, from the shared set; shown ticked and locked in a department's view. */
  inherited: ReadonlySet<Perm>;
  departmentId: number | null;
  departmentName: string | null;
}) {
  const t = useTranslations("permissions.leaders");
  const locale = useLocale();
  const setShared = useSetShared();
  const setDepartment = useSetDepartment();
  const [chosen, setChosen] = React.useState<Set<Perm>>(new Set(initial));
  const dirty = chosen.size !== initial.length || initial.some((p) => !chosen.has(p));
  const pending = setShared.isPending || setDepartment.isPending;

  const byKey = new Map(catalogue.map((p) => [p.key, p]));
  const grouped = new Set<Perm>(Object.values(PERM_GROUPS).flat());
  const groups = (Object.entries(PERM_GROUPS) as [PermGroup, Perm[]][]).map(([group, keys]) => {
    const extra = group === "system" ? catalogue.filter((p) => !grouped.has(p.key)).map((p) => p.key) : [];
    return { group, rows: [...keys, ...extra].flatMap((k) => byKey.get(k) ?? []) };
  });

  const onSave = async () => {
    const perms = [...chosen];
    try {
      if (departmentId === null) await setShared.mutateAsync(perms);
      else await setDepartment.mutateAsync({ departmentId, perms });
      toast.success(t("saved"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };

  const toggle = (key: Perm, on: boolean) =>
    setChosen((current) => {
      const next = new Set(current);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  return (
    <div className="flex flex-col gap-5">
      {groups.map(({ group, rows }) =>
        rows.length === 0 ? null : (
          <fieldset key={group} className="flex flex-col gap-2">
            <legend className="border-line mb-2 w-full border-b pb-2 text-[15px] font-bold">
              {t(`groups.${group}`)}
            </legend>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((p) => {
                const locked = STAFF_BASICS.has(p.key) ? "staff" : inherited.has(p.key) ? "shared" : null;
                return (
                  <label
                    key={p.key}
                    className={cn(
                      "flex min-h-12 items-start gap-2.5 rounded-lg px-3 py-2.5 text-sm",
                      locked ? "bg-surface-2 border border-transparent" : "bg-card border-line hover:border-line-strong has-[[data-state=checked]]:border-blue has-[[data-state=checked]]:bg-blue-soft/40 cursor-pointer border transition-colors",
                    )}
                  >
                    <Checkbox
                      className="mt-0.5"
                      checked={locked !== null || chosen.has(p.key)}
                      disabled={locked !== null}
                      onCheckedChange={(v) => toggle(p.key, v === true)}
                    />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className={cn("font-bold", locked && "text-ink-2 font-medium")}>
                        {locale === "ar" ? p.ar_label : p.label}
                      </span>
                      {locked ? (
                        <span className="text-ink-2 flex items-center gap-1 text-xs">
                          <Lock className="h-3 w-3" />
                          {t(locked === "staff" ? "lockedStaff" : "lockedShared")}
                        </span>
                      ) : DEPARTMENT_SCOPED.has(p.key) ? (
                        <span className="text-ink-2 text-xs">
                          {departmentName ? t("ownDepartmentNamed", { department: isolate(departmentName) }) : t("ownDepartment")}
                        </span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ),
      )}
      {/* Takes the tab bar's place on a phone only while there is something to save. */}
      <div
        data-action-bar={dirty ? "" : undefined}
        className={cn(
          !dirty && "hidden",
          "bg-card border-line sticky bottom-0 z-10 -mx-4 flex items-center gap-3 border-t px-4 py-3 sm:mx-0 sm:rounded-b-lg md:max-lg:bottom-24",
        )}
      >
        <Button onClick={onSave} loading={pending} disabled={!dirty}>
          {departmentName ? t("saveDepartment", { department: isolate(departmentName) }) : t("saveShared")}
        </Button>
        {dirty ? (
          <Button variant="ghost" onClick={() => setChosen(new Set(initial))} disabled={pending}>
            {t("discard")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
