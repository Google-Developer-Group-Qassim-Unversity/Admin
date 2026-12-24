"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Award,
  CalendarDays,
  Check,
  ClipboardList,
  CornerUpLeft,
  Megaphone,
  Palette,
  PencilRuler,
  Rocket,
  ScanLine,
  Send,
  Trophy,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

import { STEPS, chaptersOf, isNow, isTeamStep, stepNow, stepsNow, type Chapter, type Line, type Step, type StepState } from "@/lib/journey";
import { useListFormat } from "@/lib/format";
import { cn } from "@/lib/utils";

export const STEP_ICON: Record<Step, LucideIcon> = {
  event: CalendarDays,
  design_brief: PencilRuler,
  logistics_brief: ClipboardList,
  send: Send,
  design: Palette,
  logistics: Truck,
  media: Megaphone,
  publish: Rocket,
  applicants: Users,
  attendance: ScanLine,
  points: Trophy,
  wrap: Award,
};

export interface LineStep {
  /** Where the step's page is; none while there is nothing behind it yet. */
  href?: string | null;
  /** Shows the step on this page instead of following its link. */
  onSelect?: () => void;
  /** Said under its name in place of the usual word: "2 left", "86 came". */
  note?: string | null;
}

/**
 * Each state's circle: solid once it is behind or now, an empty one ahead. The
 * line lives on a painted block, where the softer tokens change meaning, so
 * these are the plain state colours.
 */
const CIRCLE: Record<StepState, string> = {
  done: "bg-[var(--st-green)] text-white dark:text-pill-ink",
  // By day `--st-yellow` is ink on a yellow block, so what sits on it turns white.
  mine: "bg-[var(--st-yellow)] text-pill-ink [:root:not(.dark)_.flood[data-tone=yellow]_&]:text-white",
  theirs: "bg-[var(--st-blue)] text-white dark:text-pill-ink",
  back: "bg-[var(--st-red)] text-white dark:text-pill-ink",
  live: "bg-[var(--st-green)] text-white dark:text-pill-ink",
  later: "bg-card dark:bg-[var(--flood,var(--surface))] text-ink-3 shadow-[inset_0_0_0_3px_var(--track)]",
};
const WORD: Record<StepState, string> = {
  done: "text-ink-3 font-medium",
  mine: "text-yellow-ink font-bold",
  theirs: "text-blue-ink font-bold",
  back: "text-red-ink font-bold",
  live: "text-green-ink font-bold",
  later: "text-ink-3 font-medium",
};
/** A small mark on a row or a closed chapter. */
const MARK: Record<StepState, string> = {
  done: "bg-[var(--st-green)]",
  mine: "bg-[var(--st-yellow)]",
  theirs: "bg-[var(--st-blue)]",
  back: "bg-[var(--st-red)]",
  live: "bg-[var(--st-green)]",
  later: "bg-[var(--track)]",
};

/** What is said under a step's name: whose turn it is now, and which team a team's step belongs to. */
function useStepWord() {
  const t = useTranslations("journey.word");
  const teams = useTranslations("pipeline.teams");
  return (step: Step, state: StepState) => {
    if (state === "mine") return t("mine");
    if (state === "back") return t("back");
    if (state === "live") return t("live");
    if (isTeamStep(step)) return state === "theirs" ? t("with", { who: teams(step) }) : teams(step);
    if (state !== "theirs") return null;
    return step === "applicants" ? t("now") : step === "attendance" ? t("itsDay") : t("with", { who: t("department") });
  };
}

/**
 * The event's line: a circle for every real step, on one thick bar like the
 * logo's, straight on the block it sits in. The group that matters is open; the
 * others shrink to a short bar a step, still on the same line. A phone stacks them:
 * the open group takes the width, closed ones beside each other share a row.
 * What is happening now is painted in the colour of whose turn it is. Design
 * then Media, and Logistics beside them, run on two tracks that meet at
 * publishing, because that is how they work. The step being looked at is
 * outlined; tapping a closed group opens it.
 */
export function EventLine({
  line,
  looking,
  steps,
  className,
  ref,
}: {
  line: Line;
  looking?: Step;
  steps: Partial<Record<Step, LineStep>>;
  className?: string;
  ref?: React.Ref<HTMLElement>;
}) {
  const t = useTranslations("journey");
  const chapters = chaptersOf(line);
  const focus = looking ?? stepNow(line) ?? "wrap";
  const usual = chapters.find((c) => c.steps.includes(focus))!.key;
  // A group opened by hand stays open until the event or the reader moves on.
  const at = `${focus}|${stepsNow(line).join()}`;
  const [picked, setPicked] = React.useState<{ at: string; key: Chapter } | null>(null);
  const open = picked?.at === at ? picked.key : usual;

  return (
    <nav ref={ref} aria-label={t("label")} className={cn("flex scroll-mt-24 flex-wrap gap-x-2 gap-y-1 md:flex-nowrap md:gap-3", className)}>
      {chapters.map((chapter) => {
        const done = chapter.steps.every((step) => line[step] === "done");
        if (chapter.key !== open) {
          return (
            <button
              key={chapter.key}
              type="button"
              aria-expanded={false}
              onClick={() => setPicked({ at, key: chapter.key })}
              className="hover:bg-surface-2 focus-visible:outline-ring flex min-h-11 min-w-0 flex-auto flex-col justify-center gap-1.5 rounded-xl px-2 py-1.5 text-start transition-colors outline-none focus-visible:outline-2 md:flex-1 md:items-stretch md:justify-start md:gap-0 md:py-3"
            >
              <span className={cn("flex items-center gap-1.5 text-[15px] leading-tight font-bold md:mb-3.5", done && "text-green-ink")}>
                {done ? <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden="true" /> : null}
                {t(`chapters.${chapter.key}`)}
              </span>
              <Marks line={line} steps={chapter.steps} />
            </button>
          );
        }
        return (
          <section key={chapter.key} aria-label={t(`chapters.${chapter.key}`)} className="min-w-0 py-2 max-md:basis-full md:flex-[3.4] md:py-3">
            <h2 className="mb-3.5 px-2 text-[15px] leading-tight font-bold">{t(`chapters.${chapter.key}`)}</h2>
            {chapter.key === "teams" ? (
              <Tracks line={line} looking={looking} steps={steps} />
            ) : (
              <ol className="grid auto-cols-fr grid-flow-col">
                {chapter.steps.map((step, i) => (
                  <li key={step} className="relative min-w-0">
                    {i ? <Join done={line[chapter.steps[i - 1]] === "done"} /> : null}
                    <StepCircle step={step} state={line[step] ?? "later"} selected={looking === step} {...steps[step]} />
                  </li>
                ))}
              </ol>
            )}
          </section>
        );
      })}
    </nav>
  );
}

/** The line from the middle of the step before to the middle of this one. */
function Join({ done }: { done: boolean }) {
  return <span aria-hidden="true" className={cn("absolute end-1/2 top-[15px] h-2.5 w-full", done ? "bg-[var(--st-green)]" : "bg-[var(--track)]")} />;
}

/** Two tracks at once: Design then Media, over Logistics. Both lead into publishing. */
function Tracks({ line, looking, steps }: { line: Line; looking?: Step; steps: Partial<Record<Step, LineStep>> }) {
  const circle = (step: Step) => <StepCircle step={step} state={line[step] ?? "later"} selected={looking === step} {...steps[step]} />;
  const paint = (step: Step) => (line[step] === "done" ? "border-[var(--st-green)]" : "border-[var(--track)]");
  return (
    <ol className="grid grid-cols-3 grid-rows-[repeat(2,var(--track-row))] [--track-row:100px]">
      <li className="relative min-w-0">{circle("design")}</li>
      <li className="relative min-w-0 px-2.5">
        <Join done={line.design === "done"} />
        {circle("media")}
      </li>
      <li className="relative col-start-3 row-span-2 row-start-1 min-w-0 pt-[calc(var(--track-row)/2)]">
        {/* Each track turns into the middle at the edge of this column. */}
        <span aria-hidden="true" className={cn("absolute start-[-50%] top-[15px] h-[calc(var(--track-row)/2)] w-1/2 border-e-10 border-t-10", paint("media"))} style={{ borderStartEndRadius: 24 }} />
        <span aria-hidden="true" className={cn("absolute start-[-150%] top-[calc(var(--track-row)/2+25px)] h-[calc(var(--track-row)/2)] w-[150%] border-e-10 border-b-10", paint("logistics"))} style={{ borderEndEndRadius: 24 }} />
        <span aria-hidden="true" className={cn("absolute -start-2.5 top-[calc(var(--track-row)/2+15px)] h-2.5 w-[calc(50%+10px)]", line.media === "done" && line.logistics === "done" ? "bg-[var(--st-green)]" : "bg-[var(--track)]")} />
        {circle("publish")}
      </li>
      <li className="relative col-start-1 row-start-2 min-w-0">{circle("logistics")}</li>
    </ol>
  );
}

function StepCircle({ step, state, selected, href, onSelect, note }: LineStep & { step: Step; state: StepState; selected: boolean }) {
  const t = useTranslations("journey");
  const word = useStepWord();
  const Icon = state === "done" ? Check : state === "back" ? CornerUpLeft : STEP_ICON[step];
  const said = note ?? word(step, state);
  const body = (
    <>
      <span className={cn("animate-step-dot grid size-10 place-items-center rounded-full", CIRCLE[state])} key={state}>
        <Icon className="size-[19px]" strokeWidth={state === "done" ? 3 : 2.2} aria-hidden="true" />
      </span>
      <span className={cn("mt-1.5 text-[12.5px] leading-[1.25] text-balance sm:text-[14.5px]", isNow(state) || selected ? "font-bold" : "font-medium", state === "later" && !selected && "text-ink-2")}>
        {t(`steps.${step}`)}
      </span>
      {said ? <span className={cn("mt-0.5 text-[12.5px] leading-tight", WORD[state])}>{said}</span> : null}
      {state === "done" || state === "later" ? <span className="sr-only">{t(`word.${state}`)}</span> : null}
    </>
  );
  // Over the line that joins it to the next.
  const shape = "relative z-1 mx-auto flex w-full max-w-[148px] min-w-0 flex-col items-center rounded-xl px-1 pb-1.5 text-center";
  if (!href) {
    return (
      <span className={shape} title={t("notYet")}>
        {body}
        <span className="sr-only">{t("notYet")}</span>
      </span>
    );
  }
  return (
    <Link
      href={href}
      prefetch={!onSelect}
      scroll={!onSelect}
      aria-current={selected ? "step" : undefined}
      onClick={
        onSelect
          ? (e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return;
              e.preventDefault();
              onSelect();
            }
          : undefined
      }
      className={cn(
        shape,
        "group outline-none focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-4",
        // The outline says where the reader is, never whose turn it is.
        selected ? "after:border-foreground after:absolute after:-inset-x-0 after:-top-1.5 after:bottom-[-2px] after:rounded-xl after:border-2" : "hover:[&>span:nth-child(2)]:underline underline-offset-4",
      )}
    >
      {body}
    </Link>
  );
}

function Marks({ line, steps }: { line: Line; steps: readonly Step[] }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5 md:h-10 md:gap-1" aria-hidden="true">
      {steps.map((step) => (
        <i key={step} className={cn("block h-2.5 rounded-full md:w-auto md:basis-0", isNow(line[step]) ? "w-6 md:grow-[2.4]" : "w-2.5 md:grow", MARK[line[step] ?? "later"])} />
      ))}
    </span>
  );
}

/**
 * The same line in a list: a mark a step in its three groups, longer where it
 * is now. The words beside it say the rest, so it carries none. On a painted
 * row the colour of now is the ground, so now is drawn in ink.
 */
export function RowLine({ line, className }: { line: Line; className?: string }) {
  const t = useTranslations("journey");
  const list = useListFormat();
  const now = stepsNow(line);
  const words = now.length ? t("nowAt", { steps: list(now.map((step) => t(`steps.${step}`))) }) : t(line.wrap === "done" ? "finished" : "notMoving");
  return (
    <span role="img" aria-label={words} className={cn("flex items-center gap-2.5 @min-[860px]:grid @min-[860px]:grid-cols-3 @min-[860px]:gap-4", className)}>
      {[STEPS.slice(0, 4), STEPS.slice(4, 8), STEPS.slice(8)].map((steps, i) => (
        <span key={i} className="flex items-center gap-1">
          {steps.map((step) =>
            line[step] ? (
              <i
                key={step}
                className={cn("block h-2 rounded-full @min-[860px]:h-2.5", isNow(line[step]) ? "w-3.5 @min-[860px]:w-auto @min-[860px]:grow-[2.4]" : "w-1.5 @min-[860px]:w-auto @min-[860px]:grow", "@min-[860px]:basis-0", MARK[line[step]!], isNow(line[step]) && "[.flood_&]:bg-foreground")}
              />
            ) : null,
          )}
        </span>
      ))}
    </span>
  );
}
