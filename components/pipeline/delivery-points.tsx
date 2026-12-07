"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Check, Clock, EyeOff, FileText, Link2, Loader2, Lock, Minus, Upload, X } from "lucide-react";
import { toast } from "sonner";

import { SectionHead } from "@/components/najdi";
import { FormSection } from "@/components/pipeline/form-kit";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useAccess } from "@/hooks/use-access";
import { useSetTemplate, useTickExtra } from "@/hooks/use-pipeline";
import { isolate, useFormatters } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { EventRequestDetail, KpiItem, KpiState, PipelineTeam, TaskExtra } from "@/lib/pipeline-types";

/**
 * Delivery points (GDG-59): what Design, Logistics and Media earn on each event.
 *
 * Two audiences. Every team member sees what it can hand over or tick (the
 * template, the Logistics and Media extras); only `kpi.view` (super admins by
 * default) sees the points: the backend sends `request.kpi` to them alone, so
 * every points piece here renders nothing when it is absent.
 */

function kpiTeam(request: EventRequestDetail, team: PipelineTeam) {
  return request.kpi?.teams.find((t) => t.team === team) ?? null;
}

/** "+10" beside an item, for whoever sees the points. Nothing for an item that doesn't fit the event. */
export function PointsTag({ request, team, item }: { request: EventRequestDetail; team: PipelineTeam; item: string }) {
  const found = kpiTeam(request, team)?.items.find((i) => i.item === item);
  if (!found || found.state === "na") return null;
  return (
    <span
      dir="ltr"
      className="bg-sunk text-ink-2 tabular inline-flex h-[22px] items-center rounded-[3px] px-[7px] text-[12px] font-bold whitespace-nowrap"
    >
      +{found.points}
    </span>
  );
}

/** Each team's points for the station rail, as "30/40". */
export function railPoints(request: EventRequestDetail): Partial<Record<PipelineTeam, string>> {
  const out: Partial<Record<PipelineTeam, string>> = {};
  for (const t of request.kpi?.teams ?? []) out[t.team] = `${t.earned}/${t.max}`;
  return out;
}

const STATE_ICON: Record<KpiState, React.ComponentType<{ className?: string }> | null> = {
  on: Check,
  open: null,
  waiting: Clock,
  later: Lock,
  missed: X,
  na: Minus,
};

const STATE_BOX: Record<KpiState, string> = {
  on: "text-door-green-ink",
  open: "border-[1.5px] border-dashed border-input",
  waiting: "bg-sunk text-ink-2",
  later: "bg-sunk text-ink-2",
  missed: "bg-door-madder-soft text-door-madder-ink",
  na: "bg-sunk text-ink-3",
};

/** The team's points on this event, item by item. First in the station's side column. */
export function TeamPointsCard({ request, team }: { request: EventRequestDetail; team: PipelineTeam }) {
  const t = useTranslations("pipeline.kpi");
  const tt = useTranslations("pipeline.teams");
  const fmt = useFormatters();
  const points = kpiTeam(request, team);
  if (!points) return null;
  const kpi = request.kpi!;
  const locks = kpi.locks_on ? fmt.date(kpi.locks_on) : null;
  const percent = points.max ? Math.round((points.earned / points.max) * 100) : 0;

  return (
    <section
      aria-labelledby={`kpi-${team}`}
      className="bg-card ring-rule flex min-w-0 flex-col gap-3 rounded-xl px-4 pt-3 pb-4 ring-1 sm:px-5"
    >
      <div className="border-foreground flex items-start justify-between gap-2.5 border-b pb-2">
        <h3 id={`kpi-${team}`} className="text-base font-bold">
          {t("title", { team: isolate(tt(team)) })}
        </h3>
        <span className="text-ink-2 inline-flex shrink-0 items-center gap-1 pt-0.5 text-[11.5px] font-bold">
          <EyeOff className="size-[13px]" aria-hidden="true" />
          {t("onlyYou")}
        </span>
      </div>
      <div className="flex items-baseline gap-1.5">
        <b className="tabular text-[40px] leading-none font-bold">{points.earned}</b>
        <span className="text-ink-2 font-bold">{t("of", { max: points.max })}</span>
      </div>
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={points.max}
        aria-valuenow={points.earned}
        aria-label={t("meter")}
        className="bg-sunk flex h-2 overflow-hidden rounded-[2px] shadow-[inset_0_0_0_1px_var(--rule)]"
      >
        <i className="bg-door-green block h-full transition-[width] duration-300" style={{ width: `${percent}%` }} />
      </div>
      <ul className="flex flex-col">
        {points.items.map((item) => (
          <PointsRow key={item.item} request={request} team={team} item={item} />
        ))}
      </ul>
      <p className="bg-sunk text-ink-2 rounded-[4px] px-[11px] py-[9px] text-[12.5px] leading-relaxed">
        {request.stage === "cancelled"
          ? t("note.cancelled")
          : kpi.counted
            ? t("note.counted", { team: isolate(tt(team)), date: locks ?? "" })
            : t("note.later", { team: isolate(tt(team)), date: locks ?? "" })}
      </p>
    </section>
  );
}

function PointsRow({ request, team, item }: { request: EventRequestDetail; team: PipelineTeam; item: KpiItem }) {
  const t = useTranslations("pipeline.kpi");
  const fmt = useFormatters();
  const Icon = STATE_ICON[item.state];
  const extra = request.tasks.find((x) => x.team === team)?.extras?.find((e) => e.item === item.item);
  const sub =
    item.state === "na"
      ? t("state.na")
      : item.state === "later" && extra?.opens_on
        ? t("state.later", { date: fmt.date(extra.opens_on) })
        : item.state === "missed"
          ? t("state.missed")
          : item.kind === "on_time"
            ? item.state === "waiting"
              ? t(`onTime.${team}`)
              : null
            : item.state === "on" && extra?.done_by
              ? t("state.by", { name: isolate(extra.done_by.name) })
              : null;

  return (
    <li
      data-state={item.state}
      className={cn(
        "border-rule grid grid-cols-[18px_minmax(0,1fr)_auto] items-start gap-2.5 border-b py-[9px] last:border-b-0",
        item.state === "na" && "opacity-55",
      )}
    >
      <span className={cn("mt-0.5 grid size-[18px] place-items-center rounded-[2px]", STATE_BOX[item.state])} aria-hidden="true">
        {Icon ? <Icon className={item.state === "on" ? "size-4 stroke-[3]" : "size-[13px]"} /> : null}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-[14px] leading-snug font-bold">
          {t(`items.${team}.${item.item}`)}
          {item.kind === "required" ? <Tag tone="ochre">{t("required")}</Tag> : null}
          {item.kind === "on_time" ? <Tag>{t("auto")}</Tag> : null}
        </span>
        {sub ? <span className="text-ink-2 text-[12.5px] leading-snug">{sub}</span> : null}
        <span className="sr-only">{t(`stateName.${item.state}`)}</span>
      </span>
      <span
        dir="ltr"
        className={cn(
          "tabular text-[14px] font-bold whitespace-nowrap",
          item.state === "on" ? "text-door-green-ink" : "text-ink-3",
          (item.state === "missed" || item.state === "na") && "line-through",
        )}
      >
        {item.state === "on" ? "+" : ""}
        {item.points}
      </span>
    </li>
  );
}

function Tag({ tone, children }: { tone?: "ochre"; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "ms-1.5 inline-flex h-5 items-center rounded-[2px] px-1.5 align-[2px] text-[11.5px] font-bold whitespace-nowrap",
        tone === "ochre" ? "bg-door-ochre-soft text-door-ochre-ink" : "bg-sunk text-ink-2",
      )}
    >
      {children}
    </span>
  );
}

/**
 * What the team ticks on the request: Logistics' hospitality, bus and
 * organisation; Media's campaign and coverage. The team can tick them while it
 * has the request, even after it finished, until the event locks.
 */
export function TeamExtras({ request, team }: { request: EventRequestDetail; team: Exclude<PipelineTeam, "design"> }) {
  const t = useTranslations("pipeline.extras");
  const tk = useTranslations("pipeline.kpi");
  const fmt = useFormatters();
  const tick = useTickExtra(request.id);
  const { can } = useAccess();
  const [pending, setPending] = React.useState<string | null>(null);
  const task = request.tasks.find((x) => x.team === team);
  const extras = task?.extras ?? [];
  if (!task || task.status === "brief" || !extras.length) return null;
  const canTick = request.actions.can_tick?.includes(team) ?? false;
  // Someone else's checklist is read, not ticked; "locked" is only for after the lock date or a cancelled request.
  const onTeam = can(`pipeline.${team}`);
  const locked = onTeam && !canTick;
  // Ticking opens on a calendar day where the club is.
  const today = new Date(request.now).toLocaleDateString("en-CA", {
    timeZone: "Asia/Riyadh",
  });

  const onChange = async (extra: TaskExtra, done: boolean) => {
    setPending(extra.item);
    try {
      await tick.mutateAsync({ team, item: extra.item, done });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="bg-card ring-rule flex flex-col gap-4 rounded-xl p-4 ring-1 sm:p-6">
      <FormSection
        title={t(`${team}.title`)}
        description={canTick ? t(`${team}.hint`) : locked ? t("locked") : t(`${team}.read`)}
      >
        <ul className="flex flex-col">
          {extras.map((extra) => {
            const early = !extra.done && !!extra.opens_on && today < extra.opens_on;
            const disabled = !canTick || early || pending !== null;
            const hint =
              extra.done && extra.done_by
                ? t("doneBy", { name: isolate(extra.done_by.name) })
                : early
                  ? t("opensOn", { date: fmt.date(extra.opens_on!) })
                  : extra.item === "bus"
                    ? t("busHint")
                    : null;
            if (!onTeam) {
              return (
                <li key={extra.item} className="border-rule flex min-h-12 items-center gap-3 border-b py-2 last:border-b-0">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-[18px] shrink-0 place-items-center",
                      extra.done ? "text-door-green-ink" : "border-input border-[1.5px] border-dashed",
                    )}
                  >
                    {extra.done ? <Check className="size-4 stroke-[3]" /> : null}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={cn("text-[15px] font-bold", !extra.done && "text-ink-2")}>
                      {tk(`items.${team}.${extra.item}`)}
                    </span>
                    <span className="text-ink-2 text-[12.5px]">{extra.done ? hint : early ? t("opensOnRead", { date: fmt.date(extra.opens_on!) }) : t("notYet")}</span>
                  </span>
                  <PointsTag request={request} team={team} item={extra.item} />
                </li>
              );
            }
            return (
              <li key={extra.item} className={cn("border-rule flex flex-col border-b last:border-b-0", early && "opacity-60")}>
                <label className={cn("flex min-h-12 items-center gap-3 py-1", disabled ? "cursor-default" : "cursor-pointer")}>
                  <Checkbox checked={extra.done} disabled={disabled} onCheckedChange={(v) => onChange(extra, v === true)} />
                  <span className="text-[15px] font-bold">{tk(`items.${team}.${extra.item}`)}</span>
                  <PointsTag request={request} team={team} item={extra.item} />
                  {pending === extra.item ? <Loader2 className="text-ink-2 size-4 animate-spin" aria-hidden="true" /> : null}
                </label>
                {hint ? <p className="text-ink-2 -mt-1 ps-[30px] pb-2.5 text-[12.5px]">{hint}</p> : null}
              </li>
            );
          })}
        </ul>
      </FormSection>
    </div>
  );
}

const TEMPLATE_ACCEPT = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-powerpoint",
  "application/vnd.oasis.opendocument.presentation",
];
const TEMPLATE_MAX_BYTES = 30 * 1024 * 1024;

/**
 * Design's presentation template: optional, a PDF or PowerPoint file or a link
 * (Google Slides). Design can hand it over until the event's last day, after it
 * finished too. Everyone who can see the request can open it.
 */
export function DesignTemplate({ request }: { request: EventRequestDetail }) {
  const t = useTranslations("pipeline.template");
  const set = useSetTemplate(request.id);
  const input = React.useRef<HTMLInputElement>(null);
  const [link, setLink] = React.useState("");
  const [linking, setLinking] = React.useState(false);
  const task = request.tasks.find((x) => x.team === "design");
  const url = (task?.deliverable?.template_url as string | undefined) ?? null;
  const name = (task?.deliverable?.template_name as string | undefined) ?? null;
  const canEdit = request.actions.can_upload_template ?? false;
  if (!task || task.status === "brief" || (!canEdit && !url)) return null;

  const run = async (value: File | string | null, done: string) => {
    try {
      await set.mutateAsync(value);
      toast.success(done);
      setLinking(false);
      setLink("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (!TEMPLATE_ACCEPT.includes(file.type)) return void toast.error(t("wrongType"));
    if (file.size > TEMPLATE_MAX_BYTES) return void toast.error(t("tooLarge"));
    void run(file, t("uploaded"));
  };

  const onLink = (event: React.FormEvent) => {
    event.preventDefault();
    const value = link.trim();
    if (!/^https?:\/\/\S+\.\S+/.test(value)) return void toast.error(t("notALink"));
    void run(value, t("linked"));
  };

  return (
    <section aria-labelledby="template-title" className="flex flex-col gap-3">
      <SectionHead
        id="template-title"
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            {t("title")}
            <span className="bg-sunk text-ink-2 inline-flex h-5 items-center rounded-[2px] px-1.5 text-[11.5px] font-bold">
              {t("optional")}
            </span>
            <PointsTag request={request} team="design" item="template" />
          </span>
        }
      />
      {canEdit ? <p className="text-ink-2 text-[13px]">{t("hint")}</p> : null}

      {url ? (
        <div className="bg-card flex items-center gap-3 rounded-[4px] px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--rule)]">
          <span className="bg-sunk text-ink-2 grid size-10 shrink-0 place-items-center rounded-[3px]">
            {name ? <FileText className="size-5" /> : <Link2 className="size-5" />}
          </span>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="flex min-w-0 flex-1 flex-col text-[14px] font-bold underline-offset-2 hover:underline"
          >
            <bdi className="truncate">{name ?? url}</bdi>
            <span className="text-ink-2 text-[12.5px] font-medium">{name ? t("openFile") : t("openLink")}</span>
          </a>
          {canEdit ? (
            <Button variant="outline" size="sm" disabled={set.isPending} onClick={() => run(null, t("removed"))}>
              {t("remove")}
            </Button>
          ) : null}
        </div>
      ) : linking ? (
        <form onSubmit={onLink} noValidate className="flex flex-wrap items-center gap-2">
          <Input
            type="url"
            inputMode="url"
            dir="ltr"
            autoFocus
            maxLength={500}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://docs.google.com/presentation/…"
            aria-label={t("linkLabel")}
            className="min-w-0 flex-[1_1_240px]"
          />
          <Button type="submit" disabled={set.isPending}>
            {set.isPending ? <Loader2 className="animate-spin" /> : null}
            {t("addLink")}
          </Button>
          <Button type="button" variant="ghost" onClick={() => setLinking(false)}>
            {t("cancel")}
          </Button>
        </form>
      ) : (
        <div className="border-input grid gap-3 rounded-[4px] border-[1.5px] border-dashed p-3.5 sm:flex sm:flex-wrap sm:items-center">
          <span className="flex flex-col gap-0.5 sm:flex-[1_1_200px]">
            <b className="text-[14px]">{t("empty")}</b>
            <span className="text-ink-2 text-[12.5px]">{t("types")}</span>
          </span>
          <input
            ref={input}
            type="file"
            accept={TEMPLATE_ACCEPT.join(",")}
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              onFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button variant="outline" disabled={set.isPending} onClick={() => input.current?.click()}>
            {set.isPending ? <Loader2 className="animate-spin" /> : <Upload />}
            {t("upload")}
          </Button>
          <Button variant="outline" disabled={set.isPending} onClick={() => setLinking(true)}>
            <Link2 />
            {t("pasteLink")}
          </Button>
        </div>
      )}
    </section>
  );
}
