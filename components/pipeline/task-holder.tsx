"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { CalendarClock, Hand, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { useJourneyWords } from "@/components/journey";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTakeTask } from "@/hooks/use-pipeline";
import { isolate } from "@/lib/format";
import type { EventRequestDetail, PipelineTeam } from "@/lib/pipeline-types";

const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * Which person on the team has this event, and the day they expect to finish.
 * Everyone who opens it reads the line; the team's own people set it.
 */
export function TaskHolder({ request, team, mine }: { request: EventRequestDetail; team: PipelineTeam; mine: boolean }) {
  const t = useTranslations("pipeline.holder");
  const words = useJourneyWords();
  const take = useTakeTask(request.id);
  const [open, setOpen] = React.useState(false);
  const task = request.tasks.find((x) => x.team === team);
  if (task?.status !== "open") return null;
  const by = task.taken_by;
  const name = by ? isolate(by.name) : null;

  const save = async (vars: { expectedOn?: string | null; leave?: boolean }) => {
    try {
      await take.mutateAsync({ team, ...vars });
      toast.success(vars.leave ? t("left") : t("saved"));
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };

  return (
    <div className="bg-card border-line flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border px-4 py-3 shadow-[var(--e1)]">
      <span className="bg-blue-soft text-blue-ink grid size-10 shrink-0 place-items-center rounded-full" aria-hidden="true">
        {by ? <span className="text-[15px] font-black">{by.name.trim().charAt(0)}</span> : <Hand className="size-5" />}
      </span>
      <p className="flex min-w-0 flex-1 basis-48 flex-col text-[16px] leading-snug font-bold">
        {name ? t("has", { name }) : t("nobody")}
        {task.expected_on ? <span className="text-ink-2 text-[14px] font-medium">{t("expected", { day: words.day(task.expected_on) })}</span> : null}
      </p>
      {mine ? (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant={by ? "outline" : "default"}>
              {by ? <CalendarClock /> : <Hand />}
              {by ? t("change") : t("take")}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="flex w-80 flex-col gap-3">
            <p className="text-[16px] font-extrabold">{t("when")}</p>
            <div className="grid grid-cols-3 gap-2">
              {(["today", "tomorrow", "in3"] as const).map((key, i) => (
                <Button key={key} variant="outline" disabled={take.isPending} onClick={() => save({ expectedOn: inDays([0, 1, 3][i]) })}>
                  {t(key)}
                </Button>
              ))}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="expected-on">{t("other")}</Label>
              <Input id="expected-on" type="date" min={inDays(0)} defaultValue={task.expected_on ?? ""} onChange={(e) => e.target.value >= inDays(0) && save({ expectedOn: e.target.value })} />
            </div>
            {by ? (
              <Button variant="ghost" disabled={take.isPending} onClick={() => save({ leave: true })}>
                {take.isPending ? <Loader2 className="animate-spin" /> : null}
                {t("leave")}
              </Button>
            ) : (
              <Button variant="ghost" disabled={take.isPending} onClick={() => save({ expectedOn: null })}>
                {t("noDate")}
              </Button>
            )}
          </PopoverContent>
        </Popover>
      ) : null}
    </div>
  );
}
