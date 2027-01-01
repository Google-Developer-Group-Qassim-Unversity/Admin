"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { SectionHead } from "@/components/gdg";
import { ConfirmChange } from "@/components/confirm-change";
import { Button } from "@/components/ui/button";
import { MemberDetailsTrigger } from "@/components/member-details";
import { Combobox } from "@/components/ui/combobox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { useAccess } from "@/hooks/use-access";
import { useAssignments, useDepartmentGrants, useGrant, usePermissionLabel, useRevoke } from "@/hooks/use-permissions";
import { useProjectsEnabled } from "@/hooks/use-project-gallery";
import { PERM_GROUPS, type Perm } from "@/lib/access";
import type { GrantEntry } from "@/lib/permissions-types";
import { isolate, useFormatters } from "@/lib/format";

type DepartmentOption = { id: number; name: string; ar_name: string };

/** Leaders and VPs (and super admins) give their department's members extra permissions for this semester. */
export function GrantsPanel() {
  const t = useTranslations("permissions.grants");
  const locale = useLocale();
  const { access, isSuperAdmin } = useAccess();
  const assignments = useAssignments(isSuperAdmin);

  const departments: DepartmentOption[] = React.useMemo(() => {
    if (isSuperAdmin) {
      return (assignments.data?.departments ?? []).map((d) => ({ id: d.department_id, name: d.name, ar_name: d.ar_name }));
    }
    return (access?.departments ?? []).filter((d) => d.permissions.includes("permissions.grant"));
  }, [isSuperAdmin, assignments.data, access]);

  const [departmentId, setDepartmentId] = React.useState<number | null>(null);
  const selected = departmentId ?? departments[0]?.id ?? null;
  const [history, setHistory] = React.useState(false);

  if (departments.length === 0) {
    return <p className="text-ink-2 text-sm">{t("noDepartments")}</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      {departments.length > 1 ? (
        <Select value={selected ? String(selected) : ""} onValueChange={(v) => setDepartmentId(Number(v))}>
          <SelectTrigger className="w-full sm:w-64" aria-label={t("pickDepartment")}>
            <SelectValue placeholder={t("pickDepartment")} />
          </SelectTrigger>
          <SelectContent>
            {departments.map((d) => (
              <SelectItem key={d.id} value={String(d.id)}>
                {locale === "ar" ? d.ar_name : d.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
      {selected !== null ? <DepartmentGrantsView key={selected} departmentId={selected} history={history} onHistory={setHistory} /> : null}
    </div>
  );
}

function DepartmentGrantsView({
  departmentId,
  history,
  onHistory,
}: {
  departmentId: number;
  history: boolean;
  onHistory: (on: boolean) => void;
}) {
  const t = useTranslations("permissions.grants");
  const label = usePermissionLabel();
  const { data, isPending } = useDepartmentGrants(departmentId, history);
  const projects = useProjectsEnabled();
  const grant = useGrant();
  const revoke = useRevoke();
  const [memberId, setMemberId] = React.useState("");
  const [perm, setPerm] = React.useState("");
  const [revoking, setRevoking] = React.useState<GrantEntry | null>(null);

  if (isPending || !data) return <Skeleton className="h-40 w-full" />;

  const shown = (p: Perm) => projects || !(PERM_GROUPS.projects as Perm[]).includes(p);
  const grants = data.grants.filter((g) => shown(g.permission));

  const onGrant = async () => {
    try {
      await grant.mutateAsync({ departmentId, memberId: Number(memberId), perm: perm as Perm });
      toast.success(t("granted"));
      setPerm("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };

  const onRevoke = async () => {
    if (!revoking) return;
    try {
      await revoke.mutateAsync({ departmentId, grantId: revoking.id });
      setRevoking(null);
      toast.success(t("revoked"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };

  return (
    <>
      <Card lit aria-labelledby="give-permission" className="flex flex-col gap-4 p-5 sm:p-7">
        <div>
          <h2 id="give-permission" className="text-[22px] leading-tight font-black sm:text-[26px]">{t("title")}</h2>
          <p className="text-ink-2 mt-1 text-[16px] font-medium">{t("hint")}</p>
        </div>
        {data.members.length === 0 ? (
          <p className="text-[16px]">{t("noMembers")}</p>
        ) : (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <Combobox label={t("pickMember")}
              placeholder={t("pickMember")}
              searchPlaceholder={t("searchMember")}
              emptyMessage={t("noMatch")}
              options={data.members.map((m) => ({ value: String(m.member_id), label: m.name }))}
              value={memberId}
              onChange={setMemberId}
              className="sm:flex-1"
            />
            <Combobox label={t("pickPermission")}
              placeholder={t("pickPermission")}
              searchPlaceholder={t("searchPermission")}
              emptyMessage={t("noMatch")}
              options={data.grantable.filter(shown).map((p) => ({ value: p, label: label(p) }))}
              value={perm}
              onChange={setPerm}
              className="sm:flex-1"
            />
            <Button size="lg" onClick={onGrant} disabled={!memberId || !perm || grant.isPending}>
              <UserPlus />
              {t("grant")}
            </Button>
          </div>
        )}
      </Card>

      <Card aria-labelledby="have-extras" >
        <SectionHead id="have-extras" title={t("listTitle")} />
        {grants.length === 0 ? (
          <EmptyState>{t("noGrants")}</EmptyState>
        ) : (
          <ul className="flex flex-col">
            {grants.map((row) => (
              <GrantRow key={row.id} row={row} onRevoke={() => setRevoking(row)} />
            ))}
          </ul>
        )}
        <label className="text-ink-2 mt-3 flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-[15px] font-medium">
          <Switch checked={history} onCheckedChange={onHistory} />
          {t("showHistory")}
        </label>
      </Card>
      {revoking ? (
        <ConfirmChange
          title={t("revokeConfirm", { permission: label(revoking.permission), name: isolate(revoking.member.name) })}
          description={t("revokeHint")}
          action={t("revoke")}
          danger
          pending={revoke.isPending}
          onConfirm={() => void onRevoke()}
          onClose={() => setRevoking(null)}
        />
      ) : null}
    </>
  );
}

function GrantRow({ row, onRevoke }: { row: GrantEntry; onRevoke: () => void }) {
  const t = useTranslations("permissions.grants");
  const label = usePermissionLabel();
  const fmt = useFormatters();
  const revoked = row.revoked_at !== null;

  return (
    <li className="border-line flex min-h-18 items-center justify-between gap-4 border-b last:border-b-0 px-1 py-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className={`text-[16px] leading-relaxed font-bold ${revoked ? "text-ink-2 font-medium line-through" : ""}`}>
          <MemberDetailsTrigger member={{ id: row.member.member_id, name: row.member.name }} />
        </span>
        <span className="text-[15px] font-medium">{label(row.permission)}</span>
        <span className="text-ink-2 text-[14px] leading-relaxed">
          {t("grantedBy", { name: isolate(row.granted_by.name), date: fmt.date(row.granted_at) })}
          {revoked && row.revoked_by
            ? ` · ${t("revokedBy", { name: isolate(row.revoked_by.name), date: fmt.date(row.revoked_at as string) })}`
            : null}
        </span>
      </div>
      {!revoked ? (
        <Button size="sm" variant="ghost" className="text-ink-2 hover:bg-red-soft hover:text-red-ink" onClick={onRevoke}>
          <UserMinus />
          {t("revoke")}
        </Button>
      ) : null}
    </li>
  );
}
