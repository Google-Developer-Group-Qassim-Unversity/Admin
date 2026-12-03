"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { SectionHead } from "@/components/najdi";
import { FormActions } from "@/components/form-actions";
import { useEventContext } from "@/contexts/event-context";
import { useEventPoints, useUpdateEventPoints } from "@/hooks/use-event";
import { useAccess } from "@/hooks/use-access";
import { useFormatters } from "@/lib/format";
import type { EventPoints, EventRolePoints } from "@/lib/api-types";

type Draft = { type: "bonus" | "discount"; amount: string };
const draft = (value: number): Draft => ({ type: value < 0 ? "discount" : "bonus", amount: String(Math.abs(value)) });
const valid = (value: Draft) => /^\d+$/.test(value.amount) && Number(value.amount) <= 2147483647;
const delta = (value: Draft) => (value.type === "discount" ? -1 : 1) * Number(value.amount);

export default function EventPointsPage() {
  const t = useTranslations("eventPoints");
  const { event } = useEventContext();
  const query = useEventPoints(event?.id ?? 0);
  if (query.isPending) return (
    <div className="mx-auto w-full max-w-3xl space-y-4" aria-busy="true" aria-label={t("loading")}>
      <Skeleton className="h-10 w-1/2" /><Skeleton className="h-64 w-full" /><Skeleton className="h-64 w-full" />
    </div>
  );
  if (query.error) return (
    <Alert variant="destructive"><AlertTitle>{query.error.message}</AlertTitle><Button variant="outline" onClick={() => query.refetch()}>{t("retry")}</Button></Alert>
  );
  if (!event || !query.data) return null;
  return <PointsForm key={event.id} eventId={event.id} initial={query.data} />;
}

function PointsForm({ eventId, initial }: { eventId: number; initial: EventPoints }) {
  const t = useTranslations("eventPoints");
  const [student, setStudent] = React.useState(() => draft(initial.student.adjustment));
  const [department, setDepartment] = React.useState(() => draft(initial.department.adjustment));
  const mutation = useUpdateEventPoints(eventId);
  const access = useAccess();
  const canEdit = access.can("events.edit", initial.department_id);
  const invalid = !valid(student) || !valid(department);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (invalid || !canEdit || mutation.isPending) return;
    try {
      const result = await mutation.mutateAsync({ student_adjustment: delta(student), department_adjustment: delta(department) });
      setStudent(draft(result.student.adjustment));
      setDepartment(draft(result.department.adjustment));
      toast.success(t("saved"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("saveFailed"));
    }
  };
  return (
    <form onSubmit={save} className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div><h2 className="text-base font-bold">{t("title")}</h2><p className="mt-1 text-sm text-ink-2">{t("hint")}</p></div>
      {!access.isLoading && !canEdit && <p className="text-sm text-ink-2">{t("readOnly")}</p>}
      <RolePoints role="student" points={initial.student} value={student} onChange={setStudent} disabled={!canEdit || mutation.isPending} />
      <RolePoints role="department" points={initial.department} value={department} onChange={setDepartment} disabled={!canEdit || mutation.isPending} />
      {canEdit && <FormActions><Button type="submit" disabled={invalid || mutation.isPending}>{mutation.isPending ? t("saving") : t("save")}</Button></FormActions>}
    </form>
  );
}

function RolePoints({ role, points, value, onChange, disabled }: {
  role: "student" | "department"; points: EventRolePoints; value: Draft; onChange: (value: Draft) => void; disabled: boolean;
}) {
  const t = useTranslations("eventPoints");
  const fmt = useFormatters();
  const isValid = valid(value);
  const adjustment = delta(value);
  const total = points.default_points + adjustment;
  return (
    <section className="panel space-y-4" aria-labelledby={`${role}-points-title`}>
      <SectionHead id={`${role}-points-title`} title={t(role)} />
      <dl className="flex items-center justify-between gap-4"><dt className="text-sm text-ink-2">{t("default")}</dt><dd className="tabular font-bold" data-testid={`${role}-default`}>{fmt.number(points.default_points)}</dd></dl>
      <fieldset disabled={disabled} className="space-y-3">
        <legend className="mb-2 text-sm font-bold">{t("adjustment")}</legend>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("adjustmentType")}>
          {(["bonus", "discount"] as const).map((type) => (
            <Button key={type} type="button" variant={value.type === type ? "default" : "outline"} aria-pressed={value.type === type} onClick={() => onChange({ ...value, type })} data-testid={`${role}-${type}`}>
              <span aria-hidden="true">{type === "bonus" ? "+" : "−"}</span>{t(type)}
            </Button>
          ))}
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${role}-amount`}>{t("amount")}</Label>
          <Input id={`${role}-amount`} type="number" inputMode="numeric" min={0} max={2147483647} step={1} className="min-h-11" value={value.amount} onChange={(e) => onChange({ ...value, amount: e.target.value })} aria-invalid={!isValid} aria-describedby={!isValid ? `${role}-error` : undefined} />
          {!isValid && <p id={`${role}-error`} role="alert" className="text-sm text-destructive">{t("invalidAmount")}</p>}
        </div>
        <Button type="button" variant="ghost" onClick={() => onChange(draft(0))}>{t("clear")}</Button>
      </fieldset>
      <div className="space-y-3 border-t border-rule pt-4" aria-live="polite" aria-atomic="true">
        <dl className="flex items-center justify-between gap-4"><dt className="text-sm text-ink-2">{t("calculation")}</dt><dd className="tabular" dir="ltr" data-testid={`${role}-calculation`}>{fmt.number(points.default_points)} {isValid ? `${adjustment < 0 ? "−" : "+"} ${fmt.number(Math.abs(adjustment))} = ${fmt.number(total)}` : "—"}</dd></dl>
        <dl className="flex items-center justify-between gap-4"><dt className="text-sm">{t(role === "student" ? "perCheckIn" : "perDepartmentDay")}</dt><dd className="tabular font-bold" data-testid={`${role}-total`}>{isValid ? fmt.number(total) : "—"}</dd></dl>
        <dl className="flex items-center justify-between gap-4 border-t border-rule pt-3"><dt className="font-bold">{t("eventTotal")}</dt><dd className="tabular text-xl font-bold" data-testid={`${role}-event-total`}>{isValid ? fmt.number(total * points.award_count) : "—"}</dd></dl>
        <p className="text-sm text-ink-2">{t(role === "student" ? "studentTotalHint" : "departmentTotalHint", { count: points.award_count })}</p>
      </div>
    </section>
  );
}
