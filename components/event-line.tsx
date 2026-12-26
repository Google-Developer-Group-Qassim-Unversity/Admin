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

import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect";
import { STEPS, chaptersOf, isNow, isTeamStep, stepNow, stepsNow, type Chapter, type Line, type Step, type StepState } from "@/lib/journey";
import { useListFormat } from "@/lib/format";
import { NARROW, between, drawRibbon, openLayout, painted, rowLayout, type Layout, type Spot } from "@/lib/ribbon";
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

const TONE: Record<StepState, "green" | "yellow" | "blue" | "red"> = { done: "green", mine: "yellow", theirs: "blue", back: "red", live: "green", later: "blue" };
const WORD: Record<StepState, string> = {
  done: "text-ink-2 font-medium",
  mine: "text-yellow-ink font-bold",
  theirs: "text-blue-ink font-bold",
  back: "text-red-ink font-bold",
  live: "text-green-ink font-bold",
  later: "text-ink-2 font-medium",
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

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How wide the ribbon's place is, and which way it reads. */
function useRoom<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const [room, setRoom] = React.useState<{ width: number; rtl: boolean } | null>(null);
  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const width = el.clientWidth;
      const rtl = getComputedStyle(el).direction === "rtl";
      if (width) setRoom((now) => (now?.width === width && now.rtl === rtl ? now : { width, rtl }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, room };
}

/** The layout on its way to `target`: another group opening stretches the ribbon; a resize just lands. */
function useStretch(target: Layout | null, open: string): Layout | null {
  const [moving, setMoving] = React.useState<{ from: Layout; to: Layout; k: number } | null>(null);
  const shown = React.useRef<{ layout: Layout; open: string } | null>(null);
  const [last, setLast] = React.useState(open);
  // The frame the group changes in must already hold the old places, or the ribbon would blink to the new ones.
  const starting = last !== open;
  useIsomorphicLayoutEffect(() => {
    if (!target) return;
    const was = shown.current;
    shown.current = { layout: target, open };
    if (!was || was.open === open) return;
    setLast(open);
    if (was.layout.width !== target.width || still()) return setMoving(null);
    const began = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - began) / 420));
      setMoving(k < 1 ? { from: was.layout, to: target, k: 1 - (1 - k) ** 3 } : null);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    setMoving({ from: was.layout, to: target, k: 0 });
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      setMoving(null);
    };
    // Only another group moves it; a new width is a new target, not a movement.
  }, [open, target?.width]);
  if (!target) return null;
  if (moving && !starting) return between(moving.from, moving.to, moving.k);
  return target;
}

const DRAW_MS = 850;

/**
 * The ribbon, painted up to where the event is. It draws itself when the page opens, and when a step is done
 * only the new stretch is drawn, then the loop closes around where the event is now.
 */
function Ribbon({ line, layout, rtl, stroke }: { line: Line; layout: Layout; rtl: boolean; stroke: number }) {
  const id = React.useId();
  const { strands, loops } = drawRibbon(line, layout, stroke);
  const svg = React.useRef<SVGSVGElement>(null);
  const drawn = React.useRef(new Map<string, number>());
  const state = JSON.stringify(line);
  useIsomorphicLayoutEffect(() => {
    if (!svg.current) return;
    const animations: Animation[] = [];
    const undo: (() => void)[] = [];
    const quiet = still();
    let wait = 0;
    let begun = -1;
    const seen = new Set<string>();
    const order = (key: string) => (key.startsWith("loop") ? 3 : key === "request" ? 0 : key === "event" ? 2 : 1);
    const paths = [...svg.current.querySelectorAll<SVGPathElement>("[data-draw]")].sort((a, b) => order(a.dataset.draw!) - order(b.dataset.draw!));
    const total = paths.reduce((sum, path) => sum + (path.dataset.draw!.startsWith("loop") ? 0 : path.getTotalLength()), 0) || 1;
    for (const path of paths) {
      const key = path.dataset.draw!;
      const length = path.getTotalLength();
      const before = Math.min(drawn.current.get(key) ?? 0, length);
      seen.add(key);
      drawn.current.set(key, length);
      if (quiet || length - before < 2) continue;
      const loop = key.startsWith("loop");
      // Loops close together, and so do the two tracks: they are one moment.
      const group = order(key);
      if (group !== begun) {
        begun = group;
        wait = Math.max(0, ...animations.map((a) => Number(a.effect!.getComputedTiming().endTime)));
      }
      const frames: Keyframe[] = [{ strokeDasharray: `${before} ${length}` }, { strokeDasharray: `${length} ${length}` }];
      // A round cap shows as a dot even at no length, so a stretch still waiting is hidden.
      if (!before) frames.splice(0, 1, { ...frames[0], opacity: 0 }, { opacity: 1, offset: 0.02 });
      const animation = path.animate(frames, {
        duration: loop ? 420 : Math.max(180, (DRAW_MS * (length - before)) / total),
        delay: wait,
        easing: loop ? "cubic-bezier(.3,.7,.2,1)" : "linear",
        fill: "backwards",
      });
      animations.push(animation);
      undo.push(() => {
        if (animation.playState !== "finished") drawn.current.set(key, before);
        animation.cancel();
      });
    }
    for (const key of drawn.current.keys()) if (!seen.has(key)) drawn.current.delete(key);
    // One that was cut short is drawn again from where it began.
    return () => undo.forEach((step) => step());
  }, [state]);

  const shape = { strokeWidth: stroke, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return (
    <svg ref={svg} aria-hidden="true" width={layout.width} height={layout.height} className="pointer-events-none absolute inset-0 overflow-visible">
      <defs>
        {/* The empty track is see-through on a coloured page; cut out as one shape, its strands don't show where they cross. */}
        <mask id={`${id}track`} maskUnits="userSpaceOnUse" x={-40} y={-20} width={layout.width + 80} height={layout.height + 40}>
          {strands.map((s) => (s.rest ? <path key={s.key} d={s.rest} stroke="white" {...shape} /> : null))}
        </mask>
        {layout.meet
          ? (["above", "below"] as const).map((side) => (
              <clipPath key={side} id={`${id}${side}`}>
                <rect x={-40} y={side === "above" ? -200 : layout.meet![1]} width={layout.width + 80} height={200 + (side === "above" ? layout.meet![1] : 0)} />
              </clipPath>
            ))
          : null}
      </defs>
      <g transform={rtl ? `translate(${layout.width} 0) scale(-1 1)` : undefined}>
        <rect x={-40} y={-20} width={layout.width + 80} height={layout.height + 40} fill="var(--track)" mask={`url(#${id}track)`} />
        {strands.map((s) => (s.done ? <path key={s.key} data-draw={s.key} d={s.done} stroke={`var(--st-${s.colour})`} clipPath={s.side && `url(#${id}${s.side})`} {...shape} /> : null))}
        {loops.map((l) => (
          <path key={l.step} data-draw={`loop-${l.step}`} d={l.d} stroke={`var(--st-${TONE[l.state]})`} {...shape} />
        ))}
      </g>
    </svg>
  );
}

const place = (x: number, y: number) => ({ insetInlineStart: x, top: y });

/**
 * An event's steps on one ribbon: how far it has come, and the way around its pages. The group that matters
 * is open; another opens by its name or by tapping it, and the ribbon stretches there. A loop holds each step
 * happening now, in the colour of whose turn it is. The step being looked at is solid, with a bar under its name.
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
  const { ref: box, room } = useRoom<HTMLDivElement>();
  const narrow = !!room && room.width < NARROW;
  const layout = useStretch(room ? openLayout(line, open, room.width) : null, open);

  const reached = painted(line);

  const titles = chapters.map((chapter) => {
    const done = chapter.steps.every((step) => line[step] === "done");
    const span = layout?.spans[chapter.key];
    return (
      <button
        key={chapter.key}
        type="button"
        aria-expanded={chapter.key === open}
        onClick={() => setPicked({ at, key: chapter.key })}
        style={narrow || !span ? undefined : place(span.x, 0)}
        className={cn(
          "group/title focus-visible:outline-ring flex min-h-11 items-center gap-1.5 rounded-lg text-start text-[14px] leading-tight outline-none focus-visible:outline-2 sm:px-2 sm:text-[15px]",
          !narrow && "absolute z-10",
          chapter.key === open ? "cursor-default font-bold" : "text-ink-2 hover:text-foreground cursor-pointer font-medium",
        )}
      >
        {done ? <Check className="text-green-ink size-4 shrink-0" strokeWidth={3} aria-hidden="true" /> : null}
        <span className={cn(chapter.key !== open && "underline-offset-4 group-hover/title:underline")}>{t(`chapters.${chapter.key}`)}</span>
      </button>
    );
  });

  return (
    <nav ref={ref} aria-label={t("label")} className={cn("scroll-mt-24 overflow-x-clip", className)}>
      {narrow ? <div className="flex items-center justify-between gap-2 px-4">{titles}</div> : null}
      <div ref={box} className="relative" style={{ height: layout?.height ?? 180 }}>
        {room && layout ? (
          <>
            <Ribbon line={line} layout={layout} rtl={room.rtl} stroke={12} />
            {narrow ? null : titles}
            {chapters.map((chapter) => {
              const span = layout.spans[chapter.key]!;
              const isOpen = chapter.key === open;
              return (
                <ol key={chapter.key} aria-label={t(`chapters.${chapter.key}`)} inert={!isOpen}>
                  {chapter.steps.map((step) => (
                    <StepSpot
                      key={step}
                      step={step}
                      state={line[step] ?? "later"}
                      selected={looking === step}
                      reached={reached.has(step)}
                      spot={layout.spots[step]!}
                      width={span.width / (chapter.key === "teams" ? 3 : chapter.steps.length)}
                      open={isOpen}
                      {...steps[step]}
                    />
                  ))}
                </ol>
              );
            })}
            {/* All of a small group opens it. Its name above is the same button, for the keyboard. */}
            {narrow
              ? null
              : chapters.map((chapter) =>
                  chapter.key === open ? null : (
                    <button
                      key={chapter.key}
                      type="button"
                      tabIndex={-1}
                      aria-hidden="true"
                      onClick={() => setPicked({ at, key: chapter.key })}
                      style={{ insetInlineStart: layout.spans[chapter.key]!.x, width: layout.spans[chapter.key]!.width }}
                      className="absolute inset-y-0 z-5 cursor-pointer"
                    />
                  ),
                )}
          </>
        ) : null}
      </div>
    </nav>
  );
}

function StepSpot({
  step,
  state,
  selected,
  reached,
  spot,
  width,
  open,
  href,
  onSelect,
  note,
}: LineStep & { step: Step; state: StepState; selected: boolean; reached: boolean; spot: Spot; width: number; open: boolean }) {
  const t = useTranslations("journey");
  const word = useStepWord();
  const now = isNow(state);
  const Icon = state === "done" ? Check : state === "back" ? CornerUpLeft : STEP_ICON[step];
  if (!open) {
    return (
      <li className="absolute -translate-1/2 rtl:translate-x-1/2" style={place(spot.x, spot.y)}>
        <span className={cn("grid place-items-center rounded-full", now ? "text-foreground size-5" : reached ? "size-[5px] bg-white" : "bg-ink-3/60 size-[5px]")}>
          {now ? <Icon className="size-3.5" strokeWidth={2.6} aria-hidden="true" /> : null}
        </span>
      </li>
    );
  }
  const said = note ?? word(step, state);
  const body = (
    <>
      <span
        className={cn(
          "grid size-10 place-items-center rounded-full transition-[background-color,color,transform] duration-200 group-hover:scale-110 group-active:scale-95 motion-reduce:transform-none",
          selected ? "bg-primary text-primary-foreground" : now ? "text-foreground" : "bg-card dark:bg-background shadow-[var(--e1,none)]",
          !selected && !now && (state === "done" ? "text-green-ink" : "text-ink-3"),
        )}
      >
        <Icon className="size-[19px]" strokeWidth={state === "done" ? 3 : 2.2} aria-hidden="true" />
      </span>
      <span className="mt-6 flex flex-col items-center">
        <span
          className={cn(
            "text-[12.5px] leading-[1.3] text-balance sm:text-[15px]",
            now || selected ? "font-bold" : "font-medium",
            // The same bar as under an open tab.
            selected
              ? "decoration-foreground underline decoration-[2.5px] underline-offset-[6px]"
              : "underline-offset-4 group-hover:underline",
          )}
        >
          {t(`steps.${step}`)}
        </span>
        {said ? <span className={cn("text-[12.5px] leading-tight sm:text-[13px]", selected ? "mt-2" : "mt-0.5", WORD[state])}>{said}</span> : null}
      </span>
      {state === "done" || state === "later" ? <span className="sr-only">{t(`word.${state}`)}</span> : null}
    </>
  );
  const shape = "flex min-w-0 flex-col items-center px-1 text-center";
  return (
    <li className="absolute" style={{ ...place(spot.x - width / 2, spot.y - 20), width }}>
      {href ? (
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
          className={cn(shape, "group focus-visible:outline-ring rounded-xl outline-none focus-visible:outline-2 focus-visible:outline-offset-4")}
        >
          {body}
        </Link>
      ) : (
        <span className={cn(shape, "cursor-default")} title={t("notYet")}>
          {body}
          <span className="sr-only">{t("notYet")}</span>
        </span>
      )}
    </li>
  );
}

/** The same ribbon in a list row, with no names: the column heads carry the groups and the words beside it say the rest. */
export function RowLine({ line, className }: { line: Line; className?: string }) {
  const t = useTranslations("journey");
  const list = useListFormat();
  const now = stepsNow(line);
  const words = now.length ? t("nowAt", { steps: list(now.map((step) => t(`steps.${step}`))) }) : t(line.wrap === "done" ? "finished" : "notMoving");
  const { ref, room } = useRoom<HTMLDivElement>();
  const reached = painted(line);
  const layout = room ? rowLayout(line, room.width, 64) : null;
  return (
    <div ref={ref} role="img" aria-label={words} className={cn("relative h-16 min-w-0", className)}>
      {room && layout ? (
        <>
          <Ribbon line={line} layout={layout} rtl={room.rtl} stroke={6} />
          {STEPS.map((step) => {
            const spot = layout.spots[step];
            const Icon = STEP_ICON[step];
            return spot ? (
              <span
                key={step}
                className={cn("absolute grid -translate-1/2 place-items-center rounded-full rtl:translate-x-1/2", isNow(line[step]) ? "size-4" : reached.has(step) ? "size-[3px] bg-white" : "bg-ink-3/60 size-[3px]")}
                style={place(spot.x, spot.y)}
              >
                {isNow(line[step]) ? <Icon className="size-2.5" strokeWidth={2.6} /> : null}
              </span>
            ) : null;
          })}
        </>
      ) : null}
    </div>
  );
}
