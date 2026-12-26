import type { Line, Step, StepState } from "./journey";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { chaptersOf, isNow, type Chapter } from "./journey.ts";

/**
 * Where an event's ribbon runs. Everything is measured from the side reading starts on, so Arabic only
 * mirrors the drawing. One ribbon goes through every step; between the request and publishing it splits in
 * two, as the work does: Design then Media above, Logistics below.
 */

export interface Spot {
  x: number;
  y: number;
  /** The loop's radius here. */
  r: number;
}
export interface Layout {
  width: number;
  height: number;
  spots: Partial<Record<Step, Spot>>;
  /** Where each group begins and how wide it is. */
  spans: Partial<Record<Chapter, { x: number; width: number }>>;
  /** Where the ribbon enters and leaves, splits and meets. */
  start: Point;
  end: Point;
  split?: Point;
  meet?: Point;
  /** Logistics' track stays low until here, clear of Media's name above it. */
  low?: Point;
}
export type Point = [x: number, y: number];

const TEAMS_SMALL = { design: 0.16, logistics: 0.36, media: 0.56, publish: 0.9 } as const;
const even = (i: number, of: number) => (i + 0.5) / of;

/** The line in a list row: every group the same width, small. */
export function rowLayout(line: Line, width: number, height: number): Layout {
  const chapters = chaptersOf(line);
  const gap = 10;
  // The heads above the rows are three columns; "prep" stands in for the first two.
  const each = (width - gap * 2) / 3;
  const mid = height / 2;
  const layout: Layout = { width, height, spots: {}, spans: {}, start: [2, mid], end: [width - 2, mid] };
  let x = 0;
  for (const chapter of chapters) {
    const room = chapter.key === "prep" ? each * 2 + gap : each;
    small(layout, chapter, x, room, mid, 11, 11);
    x += room + gap;
  }
  return layout;
}

function small(layout: Layout, { key, steps }: { key: Chapter; steps: Step[] }, x: number, width: number, mid: number, r: number, spread: number) {
  layout.spans[key] = { x, width };
  if (key !== "teams") {
    steps.forEach((step, i) => (layout.spots[step] = { x: x + width * even(i, steps.length), y: mid, r }));
    return;
  }
  for (const step of ["design", "logistics", "media", "publish"] as const) {
    const y = step === "publish" ? mid : step === "logistics" ? mid + spread : mid - spread;
    layout.spots[step] = { x: x + width * TEAMS_SMALL[step], y, r };
  }
  layout.split = [x - width * 0.06, mid];
  layout.low = [x + width * 0.56, mid + spread];
  layout.meet = [x + width * 0.78, mid];
}

/** Under this the open group takes the whole width, and the ribbon runs off both edges to the others. */
export const NARROW = 640;
const TITLES = 44;

/** The line on an event: one group open, with room for names, and the others small beside it. */
export function openLayout(line: Line, open: Chapter, width: number): Layout {
  const chapters = chaptersOf(line);
  const at = chapters.findIndex((c) => c.key === open);
  const narrow = width < NARROW;
  const pad = narrow ? 0 : 24;
  const closed = narrow ? width * 0.7 : Math.min(180, (width - pad * 2) * 0.17);
  const wide = narrow ? width : width - pad * 2 - closed * (chapters.length - 1);
  const teams = open === "teams";
  const top = (narrow ? 0 : TITLES) + 42;
  const mid = teams ? top + 56 : top;
  const layout: Layout = { width, height: teams ? top + 194 : top + 92, spots: {}, spans: {}, start: [-20, mid + 7], end: [width + 20, mid - 5] };
  let x = narrow ? -closed * at : pad;
  chapters.forEach((chapter, i) => {
    const room = i === at ? wide : closed;
    if (i !== at) small(layout, chapter, x, room, mid, 17, 20);
    else {
      layout.spans[chapter.key] = { x, width: room };
      if (teams) {
        const column = room / 3;
        const put = (step: Step, col: number, y: number) => (layout.spots[step] = { x: x + column * (col + 0.5), y, r: 29 });
        put("design", 0, top);
        put("media", 1, top);
        put("logistics", 0, top + 112);
        put("publish", 2, mid);
        layout.split = [x - (narrow ? 10 : 4), mid];
        layout.low = [x + column * 1.5, top + 112];
        layout.meet = [x + column * 2.07, mid];
      } else {
        chapter.steps.forEach((step, n) => (layout.spots[step] = { x: x + room * even(n, chapter.steps.length), y: mid, r: 29 }));
      }
    }
    x += room;
  });
  // On a phone the ribbon starts and ends off screen, past the groups that are.
  if (narrow) {
    layout.start[0] = -closed * at - 20;
    layout.end[0] = x + 20;
  }
  return layout;
}

/** Between two layouts of the same line, for the ribbon to stretch from one to the other. */
export function between(a: Layout, b: Layout, k: number): Layout {
  if (k >= 1) return b;
  const n = (p: number, q: number) => p + (q - p) * k;
  const point = (p?: Point, q?: Point): Point | undefined => (p && q ? [n(p[0], q[0]), n(p[1], q[1])] : q);
  const spots: Layout["spots"] = {};
  for (const [step, to] of Object.entries(b.spots) as [Step, Spot][]) {
    const from = a.spots[step] ?? to;
    spots[step] = { x: n(from.x, to.x), y: n(from.y, to.y), r: n(from.r, to.r) };
  }
  const spans: Layout["spans"] = {};
  for (const [key, to] of Object.entries(b.spans) as [Chapter, { x: number; width: number }][]) {
    const from = a.spans[key] ?? to;
    spans[key] = { x: n(from.x, to.x), width: n(from.width, to.width) };
  }
  return {
    width: b.width, height: n(a.height, b.height), spots, spans,
    start: point(a.start, b.start)!, end: point(a.end, b.end)!, split: point(a.split, b.split), meet: point(a.meet, b.meet), low: point(a.low, b.low),
  };
}

const COLOURS = ["blue", "red", "yellow", "green"] as const;
export interface Strand {
  key: string;
  /** Painted, up to where the event is. */
  done: string;
  /** The painted part's colours, one a stretch, changing under each step. */
  from: number;
  to: number;
  bands: { offset: number; colour: (typeof COLOURS)[number] }[];
  /** The empty track after it. */
  rest: string;
}
export interface Loop {
  step: Step;
  state: StepState;
  d: string;
}

const f = (v: number) => Math.round(v * 10) / 10;
const curve = (a: Point, b: Point) => {
  const middle = f((a[0] + b[0]) / 2);
  return `C${middle} ${f(a[1])} ${middle} ${f(b[1])} ${f(b[0])} ${f(b[1])}`;
};

/** The ribbon itself: its strands, and a loop around every step that is happening now. */
export function drawRibbon(line: Line, layout: Layout, stroke: number, sway: number): { strands: Strand[]; loops: Loop[] } {
  const { spots } = layout;
  const strands: Strand[] = [];
  const loops: Loop[] = [];
  let colour = 0;

  /** One strand through `steps`. `reached`: the event got as far as its start. Says whether it got to its end. */
  const run = (key: string, start: Point, steps: Step[], end: Point, reached: boolean, via?: Point): boolean => {
    let [p, painting, done, rest] = [start, reached, "", ""];
    const cuts = [start[0]];
    const move = (q: Point) => {
      if (painting) {
        done = (done || `M${f(p[0])} ${f(p[1])}`) + curve(p, q);
        cuts.push(q[0]);
      } else rest = (rest || `M${f(p[0])} ${f(p[1])}`) + curve(p, q);
      p = q;
    };
    steps.forEach((step, i) => {
      const { x, y, r } = spots[step]!;
      const state = line[step] ?? "later";
      if (!isNow(state)) {
        if (state !== "done") painting = false;
        return move([x, y + (i % 2 ? sway : -sway)]);
      }
      // In under the step, around it, and out below: the way the club draws its ribbon.
      const k = r * 0.56;
      const under = y + r + stroke * 0.5;
      move([x + 2, y + r]);
      const [l, t, o] = [f(x - r), f(y), f(x + r)];
      loops.push({
        step, state,
        d: `M${f(x + 2)} ${f(y + r)}C${f(x + k)} ${f(y + r)} ${o} ${f(y + k)} ${o} ${t}C${o} ${f(y - k)} ${f(x + k)} ${f(y - r)} ${f(x)} ${f(y - r)}C${f(x - k)} ${f(y - r)} ${l} ${f(y - k)} ${l} ${t}`,
      });
      painting = false;
      p = [x + r * 0.55, under];
      rest += `M${l} ${t}C${l} ${f(y + k * 1.1)} ${f(x - k * 0.6)} ${f(under)} ${f(p[0])} ${f(under)}`;
    });
    if (via) move([Math.max(via[0], p[0] + 1), via[1]]);
    move(end);
    const [from, to] = [cuts[0], cuts[cuts.length - 1]];
    const bands = cuts.slice(1).flatMap((cut, i) => {
      const paint = COLOURS[(colour + i) % 4];
      const offset = (v: number) => (v - from) / (to - from || 1);
      return [{ offset: offset(cuts[i]), colour: paint }, { offset: offset(cut), colour: paint }];
    });
    strands.push({ key, done, from, to, bands, rest });
    return painting;
  };

  const chapters = chaptersOf(line);
  if (!layout.split) {
    run("all", layout.start, chapters.flatMap((c) => c.steps), layout.end, true);
    return { strands, loops };
  }
  const sent = run("request", layout.start, chapters[0].steps, layout.split, true);
  const made = run("make", layout.split, ["design", "media"], layout.meet!, sent);
  colour = 2;
  const placed = run("place", layout.split, ["logistics"], layout.meet!, sent, layout.low);
  colour = 3;
  run("event", layout.meet!, ["publish", ...chapters[2].steps], layout.end, made && placed);
  return { strands, loops };
}
