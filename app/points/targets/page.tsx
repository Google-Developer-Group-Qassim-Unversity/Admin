"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { ListCard } from "@/components/list-card";
import { EmptyLine, RowsSkeleton } from "@/components/najdi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApi } from "@/lib/api/client";
import { isolate, useFormatters, useTimeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MonthlyTargets } from "@/lib/pipeline-types";

const MAX = 50;

/** "2026-12" for the month `offset` months from `base` ("2026-12"). */
function shiftMonth(month: string, offset: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + offset, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function thisMonth() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" }).slice(0, 7);
}

/**
 * The monthly target (GDG-59): a super admin gives each department 0 to 50
 * points a month, beside what Design, Logistics and Media earned from delivery
 * points that month. One save sets the whole month.
 */
export default function MonthlyTargetsPage() {
  const t = useTranslations("monthlyTargets");
  const api = useApi();
  const [month, setMonth] = React.useState(thisMonth);
  const query = useQuery({
    queryKey: ["kpi", "targets", month],
    queryFn: () => api.kpi.targets(month),
  });
  const fmt = useFormatters();
  const monthName = fmt.custom(`${month}-01T12:00:00`, {
    month: "long",
    year: "numeric",
  });
  const isCurrent = month >= thisMonth();
  // Unsaved values stay put: the arrows wait until they are saved or undone.
  const [dirty, setDirty] = React.useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("previous")}
            title={dirty ? t("unsaved") : undefined}
            disabled={dirty}
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
          >
            <ChevronLeft className="rtl:-scale-x-100" />
          </Button>
          <h2 className="min-w-[9ch] text-center text-[21px] leading-tight font-extrabold">{monthName}</h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("next")}
            title={dirty ? t("unsaved") : undefined}
            disabled={isCurrent || dirty}
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
          >
            <ChevronRight className="rtl:-scale-x-100" />
          </Button>
        </div>
        {query.data ? <SetLine data={query.data} /> : null}
      </div>
      <p className="text-ink-2 max-w-[70ch] text-[14px]">{t("hint")}</p>
      {query.isPending ? (
        <RowsSkeleton rows={6} />
      ) : query.isError ? (
        <EmptyLine>{query.error instanceof Error ? query.error.message : t("failed")}</EmptyLine>
      ) : (
        <TargetsForm key={`${month}-${query.data.set_at ?? ""}`} data={query.data} monthName={monthName} onDirty={setDirty} />
      )}
    </div>
  );
}

function SetLine({ data }: { data: MonthlyTargets }) {
  const t = useTranslations("monthlyTargets");
  const ago = useTimeAgo();
  if (!data.set_by || !data.set_at) {
    return (
      <span className="bg-door-ochre-soft text-door-ochre-ink inline-flex h-6 items-center rounded-full px-2 text-xs font-bold">
        {t("notSet")}
      </span>
    );
  }
  return (
    <span className="text-ink-2 text-[13px] font-medium">
      {t("setBy", { name: isolate(data.set_by.name), when: ago(data.set_at) })}
    </span>
  );
}

function TargetsForm({
  data,
  monthName,
  onDirty,
}: {
  data: MonthlyTargets;
  monthName: string;
  onDirty: (dirty: boolean) => void;
}) {
  const t = useTranslations("monthlyTargets");
  const locale = useLocale();
  const api = useApi();
  const queryClient = useQueryClient();
  const saved = React.useMemo(
    () => Object.fromEntries(data.departments.map((d) => [d.department_id, d.target == null ? "" : String(d.target)])),
    [data],
  );
  const [values, setValues] = React.useState<Record<number, string>>(saved);
  const dirty = data.departments.some((d) => (values[d.department_id] ?? "") !== saved[d.department_id]);
  React.useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);
  const save = useMutation({
    mutationFn: (targets: { department_id: number; points: number | null }[]) => api.kpi.setTargets(data.month, targets),
    onSuccess: (fresh) => {
      queryClient.setQueryData(["kpi", "targets", data.month], fresh);
      toast.success(t("saved", { month: monthName }));
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : t("failed")),
  });

  if (data.semester_hijri_code == null) return <EmptyLine>{t("noSemester")}</EmptyLine>;
  if (!data.departments.length) return <EmptyLine>{t("empty")}</EmptyLine>;

  const parsed = data.departments.map((d) => {
    const raw = (values[d.department_id] ?? "").trim();
    const points = raw === "" ? null : Number(raw);
    return {
      department_id: d.department_id,
      points,
      bad: points !== null && (!Number.isInteger(points) || points < 0 || points > MAX),
    };
  });
  const invalid = parsed.some((p) => p.bad);

  const onSave = () => {
    if (invalid) return void toast.error(t("outOfRange"));
    save.mutate(parsed.map(({ department_id, points }) => ({ department_id, points })));
  };

  return (
    <>
      <ListCard className="max-w-[720px]">
      <ul className="flex flex-col">
        {data.departments.map((d, i) => {
          const name = locale === "ar" ? d.ar_name : d.name;
          return (
            <li
              key={d.department_id}
              className="border-line grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b px-4 py-3 last:border-b-0"
            >
              <span className="flex min-w-0 flex-col">
                <b className="truncate text-[15px]">{name}</b>
                <span className="text-ink-2 text-[13px]">
                  {d.delivery_points ? t("delivery", { points: d.delivery_points }) : t("noDelivery")}
                </span>
              </span>
              <span className="flex items-center gap-2">
                <Input
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={2}
                  value={values[d.department_id] ?? ""}
                  placeholder=""
                  aria-label={t("input", { name })}
                  aria-invalid={parsed[i].bad || undefined}
                  onChange={(e) =>
                    setValues((v) => ({
                      ...v,
                      [d.department_id]: e.target.value
                        .replace(/[^0-9٠-٩]/g, "")
                        .replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c))),
                    }))
                  }
                  className={cn("tabular w-[72px] text-center font-bold", parsed[i].bad && "border-door-madder")}
                />
                <span className="text-ink-3 text-[13px] font-bold whitespace-nowrap">{t("outOf", { max: MAX })}</span>
              </span>
              {parsed[i].bad ? (
                <span role="alert" className="text-door-madder-ink col-span-2 text-end text-[12.5px] font-bold">
                  {t("rowError")}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
      </ListCard>
      <div className="flex max-w-[720px] flex-wrap items-center gap-3">
        <Button onClick={onSave} disabled={save.isPending}>
          {save.isPending ? <Loader2 className="animate-spin" /> : null}
          {t("save", { month: monthName })}
        </Button>
        {dirty ? (
          <Button variant="ghost" onClick={() => setValues(saved)} disabled={save.isPending}>
            {t("reset")}
          </Button>
        ) : null}
        <span className="text-ink-2 text-[13px]">{dirty ? t("unsavedShort") : t("saveHint")}</span>
      </div>
    </>
  );
}
