"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Award, Check, ListChecks, ScanLine, Trophy, Users, type LucideIcon } from "lucide-react";

import { useIsomorphicLayoutEffect } from "@/hooks/use-isomorphic-layout-effect";
import { FINISHED, STOPS, progressOf, type JourneyTone, type Stop } from "@/lib/journey";
import { cn } from "@/lib/utils";

export const STOP_ICON: Record<Stop, LucideIcon> = {
  prep: ListChecks,
  applicants: Users,
  attendance: ScanLine,
  points: Trophy,
  wrap: Award,
};

/** One Google colour per finished stretch, changing under each stop. Never blended: blue into red goes mauve. */
const STRETCH = ["blue", "red", "yellow", "green", "blue", "red"];

type Point = [x: number, y: number];
interface Drawing {
  width: number;
  height: number;
  done: string;
  rest: string;
  loop: string;
  from: number;
  to: number;
  bands: { offset: string; color: string }[];
}

const curve = (a: Point, b: Point) => {
  const middle = (a[0] + b[0]) / 2;
  return `C${middle} ${a[1]} ${middle} ${b[1]} ${b[0]} ${b[1]}`;
};

/**
 * The line through the stops as they sit on the page: painted up to the stop
 * the event is at, one loop around that stop, and an empty track after it.
 */
function draw(stops: Point[], at: number, box: { width: number; height: number }, rtl: boolean, stroke: number, radius: number, sway: number): Drawing {
  const dir = rtl ? -1 : 1;
  const start = rtl ? box.width + stroke : -stroke;
  const end = rtl ? -stroke : box.width + stroke;
  const y = (i: number) => stops[i][1] + (i === at ? 0 : i % 2 ? sway : -sway);
  const passed = Math.min(at, stops.length);

  let p: Point = [start, stops[0][1] + sway * 1.5];
  let done = `M${p}`;
  for (let i = 0; i < passed; i++) {
    const q: Point = [stops[i][0], y(i)];
    done += curve(p, q);
    p = q;
  }
  let rest = "";
  let loop = "";
  let to = end;
  if (at < stops.length) {
    const [x, cy] = stops[at];
    const k = radius * 0.56;
    const bottom = cy + radius - 1;
    const under = cy + radius + stroke * 0.55;
    const q: Point = [x + dir * 2, bottom];
    done += curve(p, q);
    loop =
      `M${q}C${x + dir * k} ${bottom} ${x + dir * radius} ${cy + k} ${x + dir * radius} ${cy}` +
      `C${x + dir * radius} ${cy - k} ${x + dir * k} ${cy - radius} ${x} ${cy - radius}` +
      `C${x - dir * k} ${cy - radius} ${x - dir * radius} ${cy - k} ${x - dir * radius} ${cy}`;
    p = [x + dir * radius * 0.55, under];
    rest = `M${x - dir * radius} ${cy}C${x - dir * radius} ${cy + k * 1.1} ${x - dir * k * 0.6} ${under} ${p[0]} ${under}`;
    for (let i = at + 1; i < stops.length; i++) {
      const next: Point = [stops[i][0], y(i)];
      rest += curve(p, next);
      p = next;
    }
    rest += curve(p, [end, stops[stops.length - 1][1] - sway]);
    to = q[0];
  } else {
    done += curve(p, [end, stops[stops.length - 1][1]]);
  }
  const cuts = [start, ...stops.slice(0, passed).map((s) => s[0]), to];
  const bands = cuts.slice(1).flatMap((cut, i) => {
    const color = `var(--st-${STRETCH[i]})`;
    const offset = (v: number) => ((v - start) / (to - start || 1)).toFixed(4);
    return [{ offset: offset(cuts[i]), color }, { offset: offset(cut), color }];
  });
  return { ...box, done, rest, loop, from: start, to, bands };
}

/** Measures the stops inside `ref` and keeps the drawing in step with them. */
function useDrawing(at: number, stroke: number, radius: number, sway: number) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [drawing, setDrawing] = React.useState<Drawing | null>(null);
  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const box = el.getBoundingClientRect();
      if (!box.width) return;
      const stops = [...el.querySelectorAll<HTMLElement>("[data-stop]")].map((node): Point => {
        const b = node.getBoundingClientRect();
        return [Math.round(b.left + b.width / 2 - box.left), Math.round(b.top + b.height / 2 - box.top)];
      });
      if (!stops.length) return;
      setDrawing(draw(stops, at, { width: box.width, height: box.height }, getComputedStyle(el).direction === "rtl", stroke, radius, sway));
      // The header behind is lit from the stop the event is at.
      const sky = el.closest<HTMLElement>(".event-sky");
      if (sky) {
        const x = stops[Math.min(at, stops.length - 1)][0] + box.left - sky.getBoundingClientRect().left;
        sky.style.setProperty("--at", `${x}px`);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    // The labels change width when the web font arrives.
    void document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [at, stroke, radius, sway]);
  return { ref, drawing };
}

function RibbonDrawing({ drawing, tone, stroke, lit }: { drawing: Drawing; tone: JourneyTone; stroke: number; lit?: boolean }) {
  const id = React.useId();
  const line = { strokeWidth: stroke, strokeLinecap: "round" as const, fill: "none" };
  return (
    <svg
      aria-hidden="true"
      width={drawing.width}
      height={drawing.height}
      viewBox={`0 0 ${drawing.width} ${drawing.height}`}
      className="pointer-events-none absolute inset-0 overflow-visible"
    >
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={drawing.from} x2={drawing.to} y1="0" y2="0">
          {drawing.bands.map((band, i) => (
            <stop key={i} offset={band.offset} stopColor={band.color} />
          ))}
        </linearGradient>
      </defs>
      <path d={drawing.rest} stroke="var(--track)" {...line} />
      <g style={lit ? { filter: `drop-shadow(0 ${stroke / 2}px ${stroke * 0.7}px color-mix(in srgb, var(--st-${tone}) 38%, transparent))` } : undefined}>
        <path d={drawing.done} stroke={`url(#${id})`} pathLength={1} className="animate-ribbon" {...line} />
        {drawing.loop ? (
          <path
            d={drawing.loop}
            stroke={`var(--st-${tone})`}
            pathLength={1}
            className="animate-ribbon"
            style={{ "--delay": "520ms" } as React.CSSProperties}
            {...line}
          />
        ) : null}
        {(
          // The light along the top of the ribbon.
          <g transform={`translate(0 ${-stroke * 0.22})`} stroke="#fff" strokeOpacity=".38" strokeWidth={stroke * 0.18} strokeLinecap="round" fill="none">
            <path d={drawing.done} pathLength={1} className="animate-ribbon" />
          </g>
        )}
      </g>
    </svg>
  );
}

export interface RibbonStop {
  key: Stop;
  /** Where the stop's page is; null while there is nothing behind it yet. */
  href: string | null;
  /** A word under its name, on wide screens. */
  note?: React.ReactNode;
}

/**
 * The event's five stops on one ribbon: how far it has come, and the way
 * around its pages. The loop holds the stop the event is AT, in the colour of
 * whose turn it is; the black pill marks the stop being LOOKED at.
 */
export function EventRibbon({
  at,
  tone,
  looking,
  stops,
  className,
}: {
  at: number;
  tone: JourneyTone;
  looking?: Stop;
  stops: RibbonStop[];
  className?: string;
}) {
  const t = useTranslations("journey");
  const { ref, drawing } = useDrawing(at, 13, 32, 5);
  return (
    <nav aria-label={t("label")} className={cn("relative overflow-x-clip", className)}>
      <div ref={ref} className="relative h-[142px] sm:h-[160px]">
        {drawing ? <RibbonDrawing drawing={drawing} tone={tone} stroke={13} lit /> : null}
        <ol className="relative grid h-full grid-cols-5 items-start px-1 pt-[34px] sm:px-4">
          {stops.map((stop, i) => {
            const Icon = STOP_ICON[stop.key];
            const done = i < at;
            const now = i === at;
            const selected = looking === stop.key;
            const body = (
              <>
                <span
                  data-stop=""
                  className={cn(
                    "relative grid size-10 place-items-center rounded-full transition-transform duration-200 group-hover:scale-110 group-active:scale-95 sm:size-11",
                    now ? "text-foreground" : "bg-card shadow-[var(--e1)]",
                    done ? "text-green-ink" : !now && "text-ink-3",
                  )}
                >
                  {done ? <Check className="size-5" strokeWidth={3} aria-hidden="true" /> : <Icon className="size-5" strokeWidth={now ? 2.4 : 2} aria-hidden="true" />}
                </span>
                <span
                  className={cn(
                    "mt-[18px] inline-flex h-7 max-w-full items-center rounded-full text-[12px] font-bold whitespace-nowrap transition-colors ltr:text-[11px] sm:text-[15px] sm:ltr:text-[15px]",
                    selected
                      ? "bg-primary text-primary-foreground px-2.5 shadow-[var(--e2)] ltr:px-1.5 sm:px-3.5 sm:ltr:px-3.5"
                      : done || now
                        ? "text-foreground group-hover:underline"
                        : "text-ink-3",
                    "underline-offset-4",
                  )}
                >
                  {t(`stops.${stop.key}`)}
                </span>
                {stop.note ? <span className="text-ink-2 mt-0.5 line-clamp-1 max-w-full px-1 text-[13px] leading-5 max-sm:hidden">{stop.note}</span> : null}
                {now ? <span className="sr-only">{t("here")}</span> : null}
              </>
            );
            const className = "group flex min-w-0 flex-col items-center rounded-2xl text-center outline-none";
            return (
              <li key={stop.key} className="min-w-0">
                {stop.href ? (
                  <Link
                    href={stop.href}
                    prefetch
                    aria-current={selected ? "page" : undefined}
                    className={cn(className, "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-4")}
                  >
                    {body}
                  </Link>
                ) : (
                  <span className={cn(className, "cursor-default [&_*]:scale-100!")} title={t("notYet")}>
                    {body}
                    <span className="sr-only">{t("notYet")}</span>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}

/** "Attendance, stop 3 of 5", for screen readers. */
function useProgressWords(at: number) {
  const t = useTranslations("journey");
  return at >= FINISHED ? t("finished") : t("progress", { stop: t(`stops.${STOPS[at]}`), n: at + 1 });
}

/** The same ribbon inside a wide row, with no labels: the column heads carry them. */
export function RowRibbon({ at, tone, className }: { at: number; tone: JourneyTone; className?: string }) {
  const { ref, drawing } = useDrawing(at, 7, 15, 4);
  const words = useProgressWords(at);
  return (
    <div ref={ref} role="img" aria-label={words} className={cn("relative grid h-20 grid-cols-5 items-center", className)}>
      {drawing ? <RibbonDrawing drawing={drawing} tone={tone} stroke={7} /> : null}
      {STOPS.map((stop, i) => {
        const Icon = STOP_ICON[stop];
        return (
          <span key={stop} className="relative grid place-items-center">
            <span
              data-stop=""
              className={cn(
                "grid place-items-center rounded-full",
                i < at ? "bg-card size-[18px] shadow-[var(--e1)]" : i === at ? "size-6" : "bg-card size-2.5 shadow-[0_0_0_3px_var(--track)]",
              )}
            >
              {i < at ? <Check className="text-green-ink size-3" strokeWidth={3.5} /> : i === at ? <Icon className="size-3.5" strokeWidth={2.6} /> : null}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** On a phone: the same five colours as a bar, with a dot where the event is. */
export function EventBar({ at, tone, className }: { at: number; tone: JourneyTone; className?: string }) {
  const words = useProgressWords(at);
  const part = progressOf(at) * 100;
  return (
    <span role="img" aria-label={words} className={cn("bg-track relative block h-2.5 w-[118px] shrink-0 rounded-full", className)}>
      <span className="absolute inset-0 overflow-hidden rounded-full">
        <span className="absolute inset-y-0 start-0 flex overflow-hidden" style={{ width: `${part}%` }}>
          {STRETCH.map((color, i) => (
            <i
              key={i}
              className="block h-full shrink-0"
              style={{ width: `${118 * (i === 0 ? 0.1 : 0.2)}px`, background: `var(--st-${color})` }}
            />
          ))}
        </span>
      </span>
      {at < FINISHED ? (
        <span
          className="border-card absolute top-1/2 size-[18px] -translate-y-1/2 rounded-full border-[3px] shadow-[var(--e1)]"
          style={{ insetInlineStart: `calc(${part}% - 9px)`, background: `var(--st-${tone})` }}
        />
      ) : null}
    </span>
  );
}
