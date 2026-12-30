"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { RowsSkeleton, SectionHead } from "@/components/gdg";
import { GivePointsSheet } from "@/components/points/give-points-sheet";
import { LogRow, useLogRows } from "@/components/points/points-log";
import { useBonuses, useGiveOptions } from "@/hooks/use-points";
import { FormActions } from "@/components/form-actions";
import { useEventContext } from "@/contexts/event-context";
import { useEventPoints, useUpdateEventPoints } from "@/hooks/use-event";
import { useAccess } from "@/hooks/use-access";
import type { Event, EventPoints, EventRolePoints } from "@/lib/api-types";

export default function EventPointsPage() {
  const t = useTranslations("eventPoints");
  const { event } = useEventContext();
  const query = useEventPoints(event?.id ?? 0);
  if (query.isPending) return (
    <div className="mx-auto w-full lg:mx-0 max-w-[960px] space-y-4" aria-busy="true" aria-label={t("loading")}>
      <Skeleton className="h-10 w-1/2" /><Skeleton className="h-64 w-full" /><Skeleton className="h-64 w-full" />
    </div>
  );
  if (query.error) return (
    <Alert variant="destructive"><AlertTitle>{query.error.message}</AlertTitle><Button variant="outline" onClick={() => query.refetch()}>{t("retry")}</Button></Alert>
  );
  if (!event || !query.data) return null;
  return (
    <div className="mx-auto flex w-full lg:mx-0 max-w-[960px] flex-col gap-6">
      <PointsForm key={event.id} eventId={event.id} initial={query.data} />
      <ExtraPoints event={event} />
    </div>
  );
}

/**
 * Points given at this event on top of attendance (winners, organising, late
 * penalties), each opening in the Give points sheet, which gives more with
 * the event already chosen. Only for those who give points.
 */
function ExtraPoints({ event }: { event: Pick<Event, "id" | "name" | "start_datetime"> }) {
  const t = useTranslations("eventPointsExtra");
  const access = useAccess();
  const allowed = access.can("points.custom");
  const bonuses = useBonuses(allowed ? event.id : undefined);
  const options = useGiveOptions(allowed);
  const rows = useLogRows(allowed ? bonuses.data ?? [] : [], {
    departments: options.departments.data ?? [],
    events: [event],
    actions: options.actions.data ?? [],
  });
  const [sheet, setSheet] = React.useState<{ bonusId: string | null } | null>(null);
  if (!allowed) return null;
  const failed = bonuses.isError || options.departments.isError || options.actions.isError;
  const loading = bonuses.isPending || options.departments.isPending || options.actions.isPending;

  return (
    <Card className="flex flex-col gap-3" aria-labelledby="extra-points-title">
      <SectionHead
        id="extra-points-title"
        title={t("title")}
        count={bonuses.data?.length || undefined}
        action={
          <Button variant="outline" size="sm" onClick={() => setSheet({ bonusId: null })}>
            <Plus />
            {t("give")}
          </Button>
        }
      />
      <p className="text-ink-2 text-[15px]">{t("hint")}</p>
      {failed ? (
        <Alert variant="destructive">
          <AlertTitle>{t("loadFailed")}</AlertTitle>
          <Button variant="outline" onClick={() => { bonuses.refetch(); options.departments.refetch(); options.actions.refetch(); }}>{t("retry")}</Button>
        </Alert>
      ) : loading ? (
        <RowsSkeleton rows={2} />
      ) : rows.length === 0 ? (
        <p className="text-ink-2 text-[15px]">{t("empty")}</p>
      ) : (
        <ul className="border-line -mx-4 flex flex-col border-t sm:-mx-5">
          {rows.map((row) => <LogRow key={row.bonus.id} row={row} hideEvent onOpen={(bonusId) => setSheet({ bonusId })} />)}
        </ul>
      )}
      <GivePointsSheet
        open={sheet !== null}
        onOpenChange={(open) => !open && setSheet(null)}
        bonusId={sheet?.bonusId ?? null}
        lockedEvent={sheet?.bonusId ? null : event}
      />
    </Card>
  );
}

function PointsForm({ eventId, initial }: { eventId: number; initial: EventPoints }) {
  const t = useTranslations("eventPoints");
  const mutation = useUpdateEventPoints(eventId);
  const access = useAccess();
  const saved = mutation.data ?? initial;
  // Held as the number itself; empty while somebody is typing a new one.
  const [value, setValue] = React.useState<Record<Role, number | null>>({ student: total(initial.student), department: total(initial.department) });
  const canEdit = access.can("events.edit", initial.department_id);
  const changed = ROLES.filter((role) => value[role] !== total(saved[role]));
  const invalid = ROLES.some((role) => value[role] === null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (invalid || !changed.length || !canEdit || mutation.isPending) return;
    try {
      await mutation.mutateAsync({
        student_adjustment: value.student! - saved.student.default_points,
        department_adjustment: value.department! - saved.department.default_points,
      });
      toast.success(t("saved"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("saveFailed"));
    }
  };

  return (
    <form onSubmit={save} className="flex w-full flex-col gap-5">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {ROLES.map((role) => (
          <RolePoints
            key={role}
            role={role}
            points={saved[role]}
            value={value[role]}
            onChange={(next) => setValue((was) => ({ ...was, [role]: next }))}
            disabled={!canEdit || mutation.isPending}
          />
        ))}
      </div>
      {!access.isLoading && !canEdit ? <p className="text-ink-2 text-[15px]">{t("readOnly")}</p> : null}
      {changed.length ? (
        <FormActions>
          <div className="me-auto flex min-w-0 flex-col justify-center text-[15px] max-md:basis-full" aria-live="polite">
            {changed.map((role) => (
              <p key={role} className="font-bold">
                {value[role] === null
                  ? t("invalidAmount")
                  : t(`change.${role}`, { from: total(saved[role]), to: value[role]!, count: saved[role].award_count })}
              </p>
            ))}
          </div>
          <Button type="button" variant="ghost" onClick={() => setValue({ student: total(saved.student), department: total(saved.department) })} disabled={mutation.isPending}>
            {t("undo")}
          </Button>
          <Button loading={mutation.isPending} type="submit" disabled={invalid || mutation.isPending}>

            {t("save")}
          </Button>
        </FormActions>
      ) : null}
    </form>
  );
}

const ROLES = ["student", "department"] as const;
type Role = (typeof ROLES)[number];
const total = (points: EventRolePoints) => points.default_points + points.adjustment;
const MAX = 2147483647;

/** What one attendee, or the department, gets: the number itself, and steps to change it. */
function RolePoints({ role, points, value, onChange, disabled }: {
  role: Role; points: EventRolePoints; value: number | null; onChange: (value: number | null) => void; disabled: boolean;
}) {
  const t = useTranslations("eventPoints");
  const base = value ?? points.default_points;
  const step = (by: number) => onChange(Math.min(MAX, base < 0 ? base + by : Math.max(0, base + by)));
  return (
    <Card className="flex flex-col gap-4" aria-labelledby={`${role}-points-title`}>
      <div>
        <h2 id={`${role}-points-title`} className="text-[19px] font-extrabold">{t(`${role}.title`)}</h2>
        <p className="text-ink-2 text-[15px]">{t(`${role}.hint`)}</p>
      </div>
      <div dir="ltr" className="flex items-center gap-2">
        <IconButton label={t("minus")} variant="outline" className="size-12" onClick={() => step(-1)} disabled={disabled || base === 0}>
          <Minus />
        </IconButton>
        <input
          type="text"
          inputMode="numeric"
          aria-label={t(`${role}.title`)}
          aria-invalid={value === null}
          disabled={disabled}
          value={value ?? ""}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const digits = e.target.value.replace(/[^0-9٠-٩]/g, "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
            onChange(digits === "" ? null : Math.min(MAX, Number(digits)));
          }}
          data-testid={`${role}-total`}
          className="tabular focus-visible:outline-ring hover:bg-surface-2 h-16 min-w-0 flex-1 rounded-xl bg-transparent transition-colors text-center text-[52px] leading-none font-black focus-visible:outline-2"
        />
        {[1, 5].map((by) => (
          <IconButton label={t("plus", { by })} key={by} variant="outline" className="tabular size-12 text-[17px] font-extrabold" onClick={() => step(by)} disabled={disabled}>
            +{by}
          </IconButton>
        ))}
      </div>
      <div className="text-ink-2 border-line flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t pt-3 text-[15px]">
        <span>{points.award_count ? t(`${role}.given`, { count: points.award_count }) : t("nobodyYet")}</span>
        {value !== points.default_points && !disabled ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(points.default_points)}>
            <RotateCcw />
            {t("backToUsual", { points: points.default_points })}
          </Button>
        ) : (
          <span>{t("usual", { points: points.default_points })}</span>
        )}
      </div>
    </Card>
  );
}
