"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Award,
  CalendarPlus,
  Check,
  CornerUpLeft,
  FileText,
  Image as ImageIcon,
  ListChecks,
  MapPin,
  Megaphone,
  Package,
  Palette,
  Rocket,
  ScanLine,
  Send,
  Ticket,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";

import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect";
import { useListFormat } from "@/lib/format";
import { chaptersOf, isNow, stepNow, stepsNow, type Chapter, type JourneyTone, type Line, type Step, type StepState } from "@/lib/journey";
import { clamp, mix, pathOf, rowSize, sceneOf, sectionPath, sizeOf, smooth, svgOf, type LoopStage } from "@/lib/loops";
import { cn } from "@/lib/utils";

export const STEP_ICON: Record<Step, LucideIcon> = {
  event: FileText,
  design_brief: Palette,
  logistics_brief: Package,
  send: Send,
  design: ImageIcon,
  logistics: MapPin,
  media: Megaphone,
  publish: Rocket,
  applicants: Users,
  attendance: ScanLine,
  points: Trophy,
  wrap: Award,
};
const CHAPTER_ICON: Record<Chapter, LucideIcon> = { request: CalendarPlus, teams: ListChecks, prep: ListChecks, event: Ticket };

export interface LineStep {
  /** Where the step's page is; none while there is nothing behind it yet. */
  href?: string | null;
  /** Shows the step on this page instead of following its link. */
  onSelect?: () => void;
}

/** A step that is now takes the colour of whose turn it is: the reader's own is red when it is late or on a clock. */
const toneOf = (state: StepState | undefined, tone: JourneyTone): JourneyTone =>
  state === "mine" ? (tone === "red" ? "red" : "yellow") : state === "back" ? "red" : state === "live" ? "green" : "blue";

const stagesOf = (line: Line, tone: JourneyTone): LoopStage[] =>
  chaptersOf(line).map((chapter) => ({
    split: chapter.key === "teams",
    steps: chapter.steps.map((step) => ({
      state: isNow(line[step]) ? "now" : line[step] === "done" ? "done" : "later",
      tone: toneOf(line[step], tone),
    })),
  }));

const isDone = (line: Line, steps: readonly Step[]) => steps.every((step) => line[step] === "done");
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const ROLL_MS = 820;

/** The mark under a name that opens something: it draws itself in from where the reading starts. */
const UNDERLINE =
  "relative after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-current after:transition-[scale] after:duration-200 rtl:after:origin-right motion-reduce:after:transition-none";
/** Two things in one place, one shown at a time: the stage's own, or the step's under the pointer. */
const LAYER = "col-start-1 row-start-1 transition-opacity duration-150";

/**
 * The event's line: one ribbon with a loop for each stage, sectioned into the
 * stage's steps. A finished step has its colour; the one happening now has the
 * colour of whose turn it is. One stage is unrolled into its steps, the one being
 * looked at. Pressing another rolls it out, and pressing a section of its loop
 * goes straight to that step. The poster and the place run side by side and meet
 * before the announcement, because that waits for both.
 *
 * React draws the links and their names. The ribbon, and where everything stands,
 * is drawn frame by frame from `lib/loops.ts`.
 */
export function EventLine({
  line,
  tone,
  looking,
  steps,
  className,
  ref,
}: {
  line: Line;
  /** Whose turn it is, for the light under the ribbon. */
  tone: JourneyTone;
  looking?: Step;
  steps: Partial<Record<Step, LineStep>>;
  className?: string;
  ref?: React.Ref<HTMLElement>;
}) {
  const t = useTranslations("journey");
  const router = useRouter();
  const chapters = chaptersOf(line);
  const focus = looking ?? stepNow(line) ?? "wrap";
  // A stage opened by hand stays open until the event or the reader moves on.
  const at = `${focus}|${stepsNow(line).join()}`;
  const [picked, setPicked] = React.useState<{ at: string; key: Chapter } | null>(null);
  const openKey = picked?.at === at ? picked.key : chapters.find((c) => c.steps.includes(focus))!.key;
  const openIndex = chapters.findIndex((c) => c.key === openKey);
  const [peek, setPeek] = React.useState<{ i: number; k: number } | null>(null);
  const stages = React.useMemo(() => stagesOf(line, tone), [line, tone]);
  const { box, ink } = useRibbon(stages, openIndex, tone, peek);

  const open = (key: Chapter, i: number, byKeyboard: boolean) => {
    setPeek(null);
    setPicked({ at, key });
    // From the keyboard, focus goes on to the first step of the stage that opened.
    if (byKeyboard) setTimeout(() => box.current?.querySelector<HTMLElement>(`a[data-stop^="${i}."]`)?.focus({ preventScroll: true }), calm() ? 30 : ROLL_MS + 20);
  };
  const follow = (step: Step) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    const { href, onSelect } = steps[step]!;
    e.preventDefault();
    setPeek(null);
    if (onSelect) onSelect();
    else router.push(href!);
  };

  return (
    <nav ref={ref} aria-label={t("label")} className={cn("relative overflow-x-clip", className)}>
      <div ref={box} className="group/line relative h-[142px] sm:h-[168px]">
        <svg ref={ink} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible" />
        <ol>
          {chapters.map((chapter, i) => {
            const done = isDone(line, chapter.steps);
            const now = chapter.steps.some((step) => isNow(line[step]));
            const begun = chapter.steps.some((step) => line[step] !== "later");
            const Icon = done ? Check : CHAPTER_ICON[chapter.key];
            const over = peek?.i === i ? peek.k : null;
            return (
              <li key={chapter.key}>
                <button
                  type="button"
                  data-mid={i}
                  aria-expanded={chapter.key === openKey}
                  onClick={(e) => open(chapter.key, i, e.detail === 0)}
                  className={cn(
                    "group/mid absolute top-0 left-0 -mt-[22px] -ml-[22px] size-11 cursor-pointer outline-none",
                    // The whole loop and its name take a thumb.
                    "group-data-phone/line:before:absolute group-data-phone/line:before:-inset-x-2.5 group-data-phone/line:before:-top-2.5 group-data-phone/line:before:-bottom-10",
                    !begun && "text-ink-2",
                  )}
                >
                  <span className="group-focus-visible/mid:outline-foreground grid size-11 place-items-center rounded-full opacity-[var(--face)] outline-offset-[-3px] transition-transform duration-200 group-hover/mid:scale-110 group-focus-visible/mid:outline-2 group-active/mid:scale-95 motion-reduce:transform-none">
                    <Icon aria-hidden="true" className={cn(LAYER, "size-[17px] sm:size-[22px]", done && "text-green-ink", over != null && "opacity-0")} strokeWidth={done ? 2.8 : 2.3} />
                    {chapter.steps.map((step, k) => {
                      const StepIcon = STEP_ICON[step];
                      return <StepIcon key={step} aria-hidden="true" className={cn(LAYER, "size-[22px]", over !== k && "opacity-0")} strokeWidth={2.3} />;
                    })}
                  </span>
                  <span className="absolute top-[calc(50%+var(--rim)+7px)] left-1/2 grid -translate-x-1/2 place-items-center text-[12px] leading-[17px] font-bold whitespace-nowrap opacity-[var(--show)] sm:text-[15px] sm:leading-[22px]">
                    <span className={cn(LAYER, UNDERLINE, over != null ? "opacity-0" : "group-hover/mid:after:scale-x-100")}>{t(`chapters.${chapter.key}`)}</span>
                    {chapter.steps.map((step, k) => (
                      <span key={step} aria-hidden="true" className={cn(LAYER, UNDERLINE, over === k ? "after:scale-x-100" : "opacity-0")}>
                        {t(`line.${step}`)}
                      </span>
                    ))}
                  </span>
                  <span className="sr-only">{t(done ? "word.done" : now ? "word.here" : "word.later")}</span>
                </button>
                {/* Each section of the loop is the way to its step. */}
                <svg data-rings={i} className="pointer-events-none absolute inset-0 size-full overflow-visible">
                  {chapter.steps.map((step, k) =>
                    steps[step]?.href ? (
                      <a
                        key={step}
                        data-ring={k}
                        href={steps[step].href!}
                        aria-label={t("stepOf", { step: t(`line.${step}`), stage: t(`chapters.${chapter.key}`) })}
                        onClick={follow(step)}
                        onPointerEnter={() => setPeek({ i, k })}
                        onPointerLeave={() => setPeek(null)}
                        onFocus={() => setPeek({ i, k })}
                        onBlur={() => setPeek(null)}
                        className="cursor-pointer outline-none"
                      >
                        <path fill="none" stroke="transparent" className="[pointer-events:stroke]" />
                      </a>
                    ) : null,
                  )}
                </svg>
                <ol>
                  {chapter.steps.map((step, k) => (
                    <li key={step}>
                      <Stop id={`${i}.${k}`} step={step} state={line[step] ?? "later"} selected={looking === step} {...steps[step]} />
                    </li>
                  ))}
                </ol>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}

/** A step on the unrolled stage. */
function Stop({ id, step, state, selected, href, onSelect }: LineStep & { id: string; step: Step; state: StepState; selected: boolean }) {
  const t = useTranslations("journey");
  const now = isNow(state);
  const Icon = state === "done" ? Check : state === "back" ? CornerUpLeft : STEP_ICON[step];
  // A phone has room for one short word a step.
  const short = `line.${step}_short`;
  const body = (
    <>
      <span
        className={cn(
          "grid size-8 place-items-center rounded-full opacity-[calc(var(--on)*3-1)] outline-offset-[-3px] sm:size-11",
          "group-focus-visible/stop:outline-foreground scale-[clamp(0,calc(var(--on)*1.5-.5),1)] group-focus-visible/stop:outline-2",
          !now && "bg-card shadow-[var(--e1)]",
          state === "done" && "text-green-ink",
        )}
      >
        <Icon aria-hidden="true" className={cn("size-[17px] transition-transform duration-200 sm:size-5", href && "group-hover/stop:scale-120 motion-reduce:transform-none")} strokeWidth={state === "done" ? 3 : 2.2} />
      </span>
      <span
        className={cn(
          "absolute top-[calc(50%+var(--off)+7px)] left-1/2 -translate-x-1/2 text-[12px] leading-[17px] whitespace-nowrap opacity-[calc(var(--on)*2-1)] sm:text-[15px] sm:leading-[22px]",
          "group-data-above/stop:top-auto group-data-above/stop:bottom-[calc(50%+var(--off)+10px)]",
          selected ? "font-extrabold" : "font-bold",
        )}
      >
        <span className={cn("block", UNDERLINE, selected ? "after:-bottom-1 after:h-[3px] after:scale-x-100" : href && "group-hover/stop:after:scale-x-100")}>
          {t.has(short) ? (
            <>
              <span className="group-data-phone/line:hidden">{t(`line.${step}`)}</span>
              <span className="hidden group-data-phone/line:inline">{t(short)}</span>
            </>
          ) : (
            t(`line.${step}`)
          )}
        </span>
      </span>
      <span className="sr-only">{t(`word.${state}`)}</span>
    </>
  );
  const shape = "group/stop absolute top-0 left-0 -mt-4 -ml-4 size-8 outline-none sm:-mt-[22px] sm:-ml-[22px] sm:size-11";
  // The circle and its name take a thumb.
  const thumb = "group-data-phone/line:before:absolute group-data-phone/line:before:-inset-x-2 group-data-phone/line:before:-top-2 group-data-phone/line:before:-bottom-8 group-data-phone/line:data-above:before:-top-9 group-data-phone/line:data-above:before:-bottom-2";
  if (!href) {
    return (
      <span data-stop={id} title={t("notYet")} className={cn(shape, "text-ink-2 cursor-default")}>
        {body}
      </span>
    );
  }
  return (
    <Link
      data-stop={id}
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
      className={cn(shape, thumb, state === "later" && "text-ink-2")}
    >
      {body}
    </Link>
  );
}

/**
 * Draws the ribbon and puts every link where the ribbon says: draws itself in when
 * the page opens, draws on when a step is done, and rolls when another stage opens.
 */
function useRibbon(stages: LoopStage[], openIndex: number, tone: JourneyTone, peek: { i: number; k: number } | null) {
  const box = React.useRef<HTMLDivElement>(null);
  const ink = React.useRef<SVGSVGElement>(null);
  const id = React.useId().replace(/\W/g, "");
  const now = React.useRef({ stages, openIndex, tone, open: [] as number[], width: 0, rtl: true, reveal: 0, total: 1, lift: {} as Record<string, number>, over: "", move: null as { from: number[]; to: number[]; at: number } | null, raf: 0, last: 0 });

  const { draw, wake } = React.useMemo(() => {
    const draw = () => {
      const root = box.current;
      const v = now.current;
      if (!root || !ink.current || !v.width) return;
      const W = v.width;
      const split = v.stages.findIndex((s) => s.split);
      const z = sizeOf(W, split < 0 ? 0 : v.open[split]);
      const scene = sceneOf(v.stages, W, z, v.open, v.lift);
      v.total = scene.total;
      root.style.height = `${z.H}px`;
      root.toggleAttribute("data-phone", z.phone);
      for (const [key, value] of [["viewBox", `0 0 ${W} ${z.H}`], ["width", W], ["height", z.H]] as const) ink.current.setAttribute(key, `${value}`);
      ink.current.innerHTML = svgOf(scene, W, z, { id, rtl: v.rtl, reveal: v.reveal, glow: v.tone });

      const X = (s: number) => (v.rtl ? W - s : s);
      const place = (el: HTMLElement | null, x: number, y: number, vars: Record<string, number | string>) => {
        if (!el) return;
        el.style.transform = `translate(${X(x)}px, ${y}px)`;
        for (const [key, value] of Object.entries(vars)) el.style.setProperty(key, `${value}`);
      };
      // Every name under the line stands on the same line, the loops' own included.
      const names = z.cy + Math.max(z.R, z.r + z.sway) + z.sw / 2 + 3;
      scene.stops.forEach((stop, i) => {
        const n = stop.steps.length;
        const mid = root.querySelector<HTMLElement>(`[data-mid="${i}"]`);
        place(mid, stop.c.s, stop.c.y, { "--show": 1 - smooth(stop.open * 5), "--face": 1 - smooth(stop.open * 4), "--rim": `${names - stop.c.y}px` });
        if (mid) mid.style.visibility = stop.open > 0.5 ? "hidden" : "";
        const rings = root.querySelector<SVGElement>(`[data-rings="${i}"]`);
        if (rings) rings.style.display = stop.open < 0.02 && !z.phone ? "" : "none";
        rings?.querySelectorAll<SVGElement>("[data-ring]").forEach((ring) => {
          ring.firstElementChild!.setAttribute("d", pathOf(sectionPath(stop, Number(ring.dataset.ring), n), W, v.rtl));
          ring.firstElementChild!.setAttribute("stroke-width", `${z.sw + 16}`);
        });
        stop.steps.forEach((knot, k) => {
          const el = root.querySelector<HTMLElement>(`[data-stop="${i}.${k}"]`);
          const above = Boolean(v.stages[i].split) && k === 0;
          const rim = knot.now ? z.r + z.sw / 2 : z.phone ? 18 : 22;
          const off = above ? (knot.now ? knot.y - (z.cy - z.fork - z.r - z.sw / 2) : rim) : v.stages[i].split && k === 1 ? rim : Math.max(rim, names - knot.y);
          place(el, knot.s, knot.y, { "--on": knot.out, "--off": `${off}px` });
          el?.toggleAttribute("data-above", above);
          if (el) el.style.visibility = knot.out < 0.05 ? "hidden" : "";
        });
      });
      // The header's light stays with where the event is.
      const at = v.stages.findIndex((s) => s.steps.some((x) => x.state === "now"));
      const here = scene.stops[at < 0 ? v.stages.length - 1 : at];
      const k = at < 0 ? here.steps.length - 1 : v.stages[at].steps.findIndex((x) => x.state === "now");
      const lit = root.closest<HTMLElement>("[data-lit]");
      if (lit) {
        const [a, b] = [root.getBoundingClientRect(), lit.getBoundingClientRect()];
        lit.style.setProperty("--at", `${Math.round(X(mix(here.c.s, here.steps[k].s, smooth(here.open))) + a.left - b.left)}px ${Math.round(z.cy + a.top - b.top)}px`);
      }
    };
    const frame = (time: number) => {
      const v = now.current;
      const still = calm();
      const dt = Math.min(40, time - (v.last || time));
      v.raf = 0;
      v.last = time;
      let busy = false;
      if (v.move) {
        const k = still ? 1 : clamp((time - v.move.at) / ROLL_MS);
        const eased = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
        const { from, to } = v.move;
        v.open = from.map((a, i) => mix(a, to[i], eased));
        if (k >= 1) v.move = null;
        else busy = true;
      }
      if (v.reveal < v.total) {
        v.reveal = still ? Infinity : v.reveal + (dt / 1500) * v.total * (1.75 - 1.35 * (v.reveal / v.total));
        busy = true;
      } else v.reveal = Infinity;
      for (const key of new Set([...Object.keys(v.lift), v.over].filter(Boolean))) {
        const to = key === v.over ? 1 : 0;
        const from = v.lift[key] ?? 0;
        const next = still ? to : from + (to - from) * (1 - Math.exp(-dt / 55));
        if (Math.abs(next - to) > 0.01) {
          v.lift[key] = next;
          busy = true;
        } else if (to) v.lift[key] = 1;
        else delete v.lift[key];
      }
      draw();
      if (busy) v.raf = requestAnimationFrame(frame);
      else v.last = 0;
    };
    const wake = () => {
      now.current.raf ||= requestAnimationFrame(frame);
    };
    return { draw, wake };
  }, [id]);

  useIsomorphicLayoutEffect(() => {
    const v = now.current;
    const to = stages.map((_, i) => (i === openIndex ? 1 : 0));
    // A step got done: the line draws on from where it had come to.
    if (v.stages !== stages && v.reveal === Infinity) v.reveal = Math.max(0, v.total - 200);
    if (v.open.length !== to.length) {
      v.open = to;
      v.move = null;
    } else if (v.openIndex !== openIndex) v.move = { from: [...v.open], to, at: performance.now() };
    Object.assign(v, { stages, openIndex, tone });
    draw();
    wake();
  }, [stages, openIndex, tone, draw, wake]);

  React.useEffect(() => {
    now.current.over = peek ? `${peek.i}.${peek.k}` : "";
    wake();
  }, [peek, wake]);

  useIsomorphicLayoutEffect(() => {
    const root = box.current!;
    const v = now.current;
    const measure = () => {
      const width = Math.round(root.clientWidth);
      if (!width || width === v.width) return;
      v.width = width;
      v.rtl = getComputedStyle(root).direction === "rtl";
      draw();
    };
    measure();
    wake();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(v.raf);
      v.raf = 0;
    };
  }, [draw, wake]);

  return { box, ink };
}

/**
 * The same line in a list: a loop a stage, and nothing opens. The words beside it
 * say the rest. On a painted row it is drawn in the row's own ink.
 */
export function RowLine({ line, tone, className }: { line: Line; tone: JourneyTone; className?: string }) {
  const t = useTranslations("journey");
  const list = useListFormat();
  const now = stepsNow(line);
  const words = now.length ? t("nowAt", { steps: list(now.map((step) => t(`steps.${step}`))) }) : t(line.wrap === "done" ? "finished" : "notMoving");
  const chapters = chaptersOf(line);
  const id = React.useId().replace(/\W/g, "");
  const box = React.useRef<HTMLSpanElement>(null);
  const ink = React.useRef<SVGSVGElement>(null);
  const stages = React.useMemo(() => stagesOf(line, tone), [line, tone]);

  useIsomorphicLayoutEffect(() => {
    const root = box.current!;
    let start = 0;
    let part = calm() ? 1 : 0;
    let raf = 0;
    const draw = () => {
      const W = Math.round(root.clientWidth);
      if (!W || !ink.current) return;
      const z = rowSize(W, root.clientHeight, stages.length);
      const scene = sceneOf(stages, W, z, stages.map(() => 0));
      ink.current.innerHTML = svgOf(scene, W, z, { id, rtl: getComputedStyle(root).direction === "rtl", reveal: part < 1 ? (1 - (1 - part) ** 2.2) * scene.total : Infinity });
    };
    const frame = (time: number) => {
      start ||= time;
      part = clamp((time - start) / 1100);
      draw();
      if (part < 1) raf = requestAnimationFrame(frame);
    };
    draw();
    if (part < 1) raf = requestAnimationFrame(frame);
    const observer = new ResizeObserver(draw);
    observer.observe(root);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [stages, id]);

  return (
    <span ref={box} role="img" aria-label={words} className={cn("row-line relative block h-11 w-[126px] shrink-0 overflow-x-clip @min-[860px]:h-[78px] @min-[860px]:w-full", className)}>
      <svg ref={ink} aria-hidden="true" className="absolute inset-0 size-full overflow-visible" />
      <span className="absolute inset-0 hidden auto-cols-fr grid-flow-col place-items-center @min-[860px]:grid">
        {/* An event made without the teams has no booking, so its first column stays empty. */}
        {chapters.length < 3 ? <i /> : null}
        {chapters.map((chapter) => {
          const done = isDone(line, chapter.steps);
          const Icon = done ? Check : CHAPTER_ICON[chapter.key];
          return <Icon key={chapter.key} className={cn("-mt-0.5 size-3.5", done ? "text-green-ink" : !chapter.steps.some((step) => isNow(line[step])) && "opacity-0")} strokeWidth={done ? 3.4 : 2.6} />;
        })}
      </span>
    </span>
  );
}
