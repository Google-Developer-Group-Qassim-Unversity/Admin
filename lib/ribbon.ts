import type { Line, Step, StepState } from "./journey";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { chaptersOf, isNow, type Chapter } from "./journey.ts";

/**
 * Where an event's ribbon runs. Everything is measured from the side reading starts on, so Arabic only
 * mirrors the drawing. One ribbon goes through every step; between the request and publishing it splits in
 * two, as the work does: Design then Media above, Logistics below. It is level, and bends only where something
 * happens: the split, the join, and the step happening now.
 */

export interface Spot {
  x: number;
  y: number;
  /** The loop's radius here. */
  r: number;
  /** In a small group: the height the ribbon keeps, and which side of it a loop stands on. */
  pass?: { y: number; side: -1 | 1 };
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

const TEAMS_SMALL = { design: 0.28, logistics: 0.405, media: 0.53 } as const;
const even = (i: number, of: number) => (i + 0.5) / of;

/** The line in a list row: every group the same width, small. */
export function rowLayout(line: Line, width: number, height: number): Layout {
  const chapters = chaptersOf(line);
  const gap = 10;
  // The heads above the rows are three columns; "prep" stands in for the first two.
  const each = (width - gap * 2) / 3;
  const mid = height / 2;
  const layout: Layout = { width, height, spots: {}, spans: {}, start: [3, mid], end: [width - 3, mid] };
  let x = 0;
  for (const chapter of chapters) {
    const room = chapter.key === "prep" ? each * 2 + gap : each;
    small(layout, line, chapter, x, room, mid, 11, 9, gap);
    x += room + gap;
  }
  return layout;
}

function small(layout: Layout, line: Line, { key, steps }: { key: Chapter; steps: Step[] }, x: number, width: number, mid: number, r: number, spread: number, gap = 0) {
  layout.spans[key] = { x, width };
  const put = (step: Step, at: number, y: number, side: -1 | 1) => {
    // There is no room to bend here, so a loop stands on the ribbon, which runs on level under it.
    layout.spots[step] = { x: x + width * at, y: isNow(line[step]) ? y + side * r : y, r, pass: { y, side } };
  };
  if (key !== "teams") return steps.forEach((step, i) => put(step, even(i, steps.length), mid, -1));
  put("design", TEAMS_SMALL.design, mid - spread, -1);
  put("media", TEAMS_SMALL.media, mid - spread, -1);
  put("logistics", TEAMS_SMALL.logistics, mid + spread, 1);
  // As far from the event's first step as those are from each other.
  put("publish", 0.875 + gap / width, mid, -1);
  layout.split = [x + width * 0.04, mid];
  layout.low = [x + width * TEAMS_SMALL.media, mid + spread];
  layout.meet = [x + width * 0.77, mid];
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
  const layout: Layout = { width, height: teams ? top + 194 : top + 92, spots: {}, spans: {}, start: [-20, mid], end: [width + 20, mid] };
  let x = narrow ? -closed * at : pad;
  chapters.forEach((chapter, i) => {
    const room = i === at ? wide : closed;
    if (i !== at) small(layout, line, chapter, x, room, mid, 16, 16);
    else {
      layout.spans[chapter.key] = { x, width: room };
      if (teams) {
        const column = room / 3;
        const put = (step: Step, col: number, y: number) => (layout.spots[step] = { x: x + column * (col + 0.5), y, r: 29 });
        put("design", 0, top);
        put("media", 1, top);
        put("logistics", 0, top + 112);
        put("publish", 2, mid);
        layout.split = [x + (narrow ? -10 : 0), mid];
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
    spots[step] = { ...to, x: n(from.x, to.x), y: n(from.y, to.y), r: n(from.r, to.r) };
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

export interface Strand {
  key: "request" | "make" | "place" | "event";
  /** Painted, up to where the event is. One colour a strand, so it only changes where the work does. */
  done: string;
  colour: "blue" | "red" | "yellow" | "green";
  /** The empty track after it. */
  rest: string;
  /** A track shows only on its own side of the middle, so neither covers the other where they part and meet. */
  side?: "above" | "below";
}
export interface Loop {
  step: Step;
  state: StepState;
  d: string;
}

const f = (v: number) => Math.round(v * 100) / 100;
const xy = ([x, y]: Point) => `${f(x)} ${f(y)}`;
const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** The steps the paint has reached: done, with everything before them on their track done too. */
export function painted(line: Line): Set<Step> {
  const steps = chaptersOf(line).flatMap((c) => c.steps);
  const before = (step: Step) =>
    steps.slice(0, steps.indexOf(step)).filter((s) => !(step === "logistics" && s === "design") && !(step === "media" && s === "logistics"));
  return new Set(steps.filter((step) => [...before(step), step].every((s) => line[s] === "done")));
}

/** How far along one of the ribbon's bends (0 to 1) it has risen by `share` of its height. */
function apart(share: number): number {
  let t = 0;
  while (t < 0.5 && t * t * (3 - 2 * t) < share) t += 0.01;
  return 1.5 * t * (1 - t) + t ** 3;
}

/** The ribbon itself: its strands, and a loop around every step that is happening now. */
export function drawRibbon(line: Line, layout: Layout, stroke: number): { strands: Strand[]; loops: Loop[] } {
  const { spots } = layout;
  const loops: Loop[] = [];
  const reached = painted(line);

  /** Goes through `path`, painting while `on`. */
  const run = (strand: Omit<Strand, "done" | "rest">, start: Point, path: (Step | Point | "wait")[], on: boolean): Strand => {
    let [p, done, rest] = [start, "", ""];
    let tail = false;
    const move = (q: Point) => {
      const half = (p[0] + q[0]) / 2;
      const [a, b]: Point[] = [[half, p[1]], [half, q[1]]];
      const curve = (from: Point, c1: Point, c2: Point, to: Point) => ` M${xy(from)}C${xy(c1)} ${xy(c2)} ${xy(to)}`;
      const add = (all: string, piece: string) => (all ? all + piece.slice(piece.indexOf("C")) : piece.trim());
      if (on) done = add(done, curve(p, a, b, q));
      else if (tail) {
        // Paint that stops short of the next step ends a little past the last one, not on it.
        const t = Math.min(0.5, (stroke * 1.3) / Math.max(1, q[0] - p[0]));
        const [ab, bc, cd] = [mix(p, a, t), mix(a, b, t), mix(b, q, t)];
        const [abc, bcd] = [mix(ab, bc, t), mix(bc, cd, t)];
        const cut = mix(abc, bcd, t);
        done = add(done, curve(p, ab, abc, cut));
        rest = curve(p, a, b, q).trim();
      } else rest = add(rest, curve(p, a, b, q));
      tail = false;
      p = q;
    };
    // Whether the last stretch only ran level, with no step at its end for the paint to go past.
    let flat = false;
    for (const stop of path) {
      // A finished track ends before the join while the other is still going.
      if (stop === "wait") {
        if (on) [on, tail] = [false, !flat];
        continue;
      }
      if (typeof stop !== "string") {
        if (stop[0] > p[0]) move(stop);
        flat = true;
        continue;
      }
      flat = false;
      const { x, y, r, pass } = spots[stop]!;
      const state = line[stop] ?? "later";
      if (!isNow(state)) {
        if (on && !reached.has(stop)) [on, tail] = [false, !!done];
        move([x, pass?.y ?? y]);
        continue;
      }
      if (pass) {
        move([x, pass.y]);
        const arc = `A${r} ${r} 0 1 ${pass.side === 1 ? 1 : 0}`;
        const foot: Point = [x, pass.y];
        loops.push({ step: stop, state, d: `M${xy(foot)}${arc} ${xy([x, pass.y + pass.side * 2 * r])}${arc} ${xy(foot)}` });
      } else {
        // In under the step and around it; the empty track closes the circle and leaves from below.
        move([x, y + r]);
        loops.push({ step: stop, state, d: `M${xy(p)}A${r} ${r} 0 1 0 ${xy([x - r, y])}` });
        rest += ` M${xy([x - r, y])}A${r} ${r} 0 0 0 ${xy(p)}`;
      }
      on = false;
    }
    return { ...strand, done, rest };
  };

  const chapters = chaptersOf(line);
  const { split, meet, low, start, end } = layout;
  if (!split || !meet || !low) {
    const publish = spots.publish!;
    const now = isNow(line.publish);
    const from: Point = [publish.x, publish.pass?.y ?? publish.y + (now ? publish.r : 0)];
    const past: Point[] = now ? [] : [[from[0] + stroke * 0.8, from[1]]];
    const request = run({ key: "request", colour: "blue" }, start, ["event", "publish", ...past], true);
    return { strands: [run({ key: "event", colour: "green" }, from, [...chapters[1].steps, end], reached.has("publish")), request], loops };
  }

  const sent = reached.has("send");
  const both = reached.has("media") && reached.has("logistics");
  const design = spots.design!;
  const lowTrack: (Step | Point)[] = [[design.x, low[1]], "logistics", low];
  const make = run({ key: "make", colour: "red", side: "above" }, split, ["design", "media", ...(both ? [] : ["wait" as const]), meet], sent);
  const place = run({ key: "place", colour: "yellow", side: "below" }, split, [...lowTrack, ...(both ? [] : ["wait" as const]), meet], sent);
  // The trunk runs on over both tracks to where they are clear of each other, so the split and the join are
  // each one clean round end. Unpainted, the tracks simply open and close.
  const clear = apart(stroke / 2 / (low[1] - split[1]));
  const fork: Point = [split[0] + (design.x - split[0]) * clear, split[1]];
  const join: Point = [meet[0] - (meet[0] - low[0]) * clear, meet[1]];
  const request = run({ key: "request", colour: "blue" }, start, [...chapters[0].steps, split, ...(sent ? [fork] : [])], true);
  const event = run({ key: "event", colour: "green" }, both ? join : meet, [meet, "publish", ...chapters[2].steps, end], both);
  return { strands: [make, place, request, event], loops };
}
