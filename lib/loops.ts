/**
 * The geometry of an event's line: one ribbon with a loop for each stage, and a
 * section of the loop for each of its steps. Opening a stage rolls its loop along
 * the line, and it leaves its steps behind it on the ribbon.
 *
 * Everything is in the reader's direction: `s` runs the way they read, `y` runs
 * down. Only `svgOf` knows about left and right. Nothing here touches the page, so
 * `event-line.tsx` can ask for any moment of the movement.
 */

export type LoopColor = "blue" | "red" | "yellow" | "green";
/** What a step is painted: a colour once the event has reached it, or nothing yet. */
export interface LoopStep {
  state: "done" | "now" | "later";
  /** Whose turn it is, while it is now. */
  tone?: LoopColor;
}
export interface LoopStage {
  steps: LoopStep[];
  /** The first two steps run side by side and meet before the third. */
  split?: boolean;
}

interface Point {
  s: number;
  y: number;
}
interface Size {
  /** The middle of the loops, and the height of the whole drawing. */
  cy: number;
  H: number;
  /** What the open side-by-side stage adds above the line, and to the whole. */
  up: number;
  tall: number;
  /** The radius of a stage's loop, and of the loop round a step that is now. */
  R: number;
  r: number;
  /** The ribbon's width, and the gap between two sections of a loop. */
  sw: number;
  gap: number;
  sway: number;
  fork: number;
  gate: number;
  join: number;
  /** The room a closed stage takes. */
  closed: number;
  /** Where the first stage begins: a row keeps its loops under the names of their stages. */
  start: number;
  lead: number;
  tail: number;
  /** Where the steps stand along an open stage, 0 to 1. */
  split: number[];
  four: number[];
  /** The same for the first stage, whose middle names are long. */
  long: number[];
  phone: boolean;
}

const PHONE: Size = { cy: 60, H: 142, up: 51, tall: 76, R: 18, r: 26, sw: 9, gap: 2.8, sway: 4, fork: 38, gate: 16, join: 20, closed: 67, start: 0, lead: 29, tail: 25, split: [0.04, 0.3, 0.71, 1], four: [0, 0.35, 0.68, 1], long: [0, 0.3, 0.655, 1], phone: true };
const WIDE: Size = { cy: 72, H: 168, up: 49, tall: 74, R: 34, r: 28, sw: 13, gap: 4, sway: 9, fork: 44, gate: 44, join: 92, closed: 186, start: 0, lead: 64, tail: 60, split: [0.1, 0.32, 0.73, 1], four: [0, 1 / 3, 2 / 3, 1], long: [0, 1 / 3, 2 / 3, 1], phone: false };

/** The sizes for a line this wide, with the side-by-side stage open this far. */
export function sizeOf(width: number, splitOpen = 0): Size {
  // On the narrowest phones the closed loops give the open stage's names more room.
  const size = width < 345 ? { ...PHONE, closed: 55, lead: 27, tail: 23 } : width < 640 ? PHONE : { ...WIDE, closed: width < 900 ? 130 : WIDE.closed };
  return { ...size, cy: size.cy + size.up * splitOpen, H: size.H + size.tall * splitOpen };
}

/** The sizes in a row of a list, where nothing opens. */
export function rowSize(width: number, height: number, stages: number, columns = 3): Size {
  const small = width < 240;
  return { ...WIDE, cy: height / 2 - 1, H: height, R: small ? 11 : 17, sw: small ? 5 : 7, r: 10, gap: small ? 2 : 2.6, sway: 3, closed: width / columns, start: (width / columns) * (columns - stages), lead: 10, tail: 10, phone: small };
}

const COLOR: LoopColor[] = ["blue", "red", "yellow", "green"];
/** How far round a loop its sections go; after them the ribbon tucks under itself and leaves. */
const TURN = 318;
const TUCK = 16;
const RAD = Math.PI / 180;

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (k: number) => {
  const c = clamp(k);
  return c * c * (3 - 2 * c);
};

const bezier = (a: Point, b: Point, c: Point, d: Point, n: number): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    const at = (k: "s" | "y") => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
    return { s: at("s"), y: at("y") };
  });
/** Level at both ends, one long S between. */
const curve = (a: Point, b: Point) => {
  const m = (a.s + b.s) / 2;
  return bezier(a, { s: m, y: a.y }, { s: m, y: b.y }, b, 26);
};
/** A strand leaving another: it turns away sooner, so no long sliver is left between them. */
const leave = (a: Point, b: Point, k1 = 0.24, k2 = 0.5) => {
  const w = b.s - a.s;
  return bezier(a, { s: a.s + w * k1, y: a.y }, { s: b.s - w * k2, y: b.y }, b, 34);
};
/** Along a loop, in degrees: 0 is its foot, then forward, over the top, and back down. */
const arc = (c: Point, r: number, from: number, to: number): Point[] => {
  const n = Math.max(2, Math.ceil(Math.abs(to - from) / 5));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = mix(from, to, i / n) * RAD;
    return { s: c.s + r * Math.sin(a), y: c.y + r * Math.cos(a) };
  });
};
const step = (a: Point, b: Point) => Math.hypot(b.s - a.s, b.y - a.y);
export const lengthOf = (p: Point[]) => p.reduce((sum, q, i) => (i ? sum + step(p[i - 1], q) : 0), 0);
/** The first `max` of a path. */
export const cut = (p: Point[], max: number): Point[] => {
  if (max <= 0) return [];
  const out = [p[0]];
  let length = 0;
  for (let i = 1; i < p.length; i++) {
    const d = step(p[i - 1], p[i]);
    if (length + d >= max) {
      const k = d ? (max - length) / d : 0;
      out.push({ s: mix(p[i - 1].s, p[i].s, k), y: mix(p[i - 1].y, p[i].y, k) });
      return out;
    }
    length += d;
    out.push(p[i]);
  }
  return out;
};

const begun = (stage: LoopStage | undefined) => !!stage && stage.steps.some((s) => s.state !== "later");

type Paint = LoopColor | "track";
interface Path {
  pts: Point[];
  color: Paint;
  /** How far along the drawing it starts, so the line draws itself in order. */
  at: number;
  /** The ribbon coming into a closed loop: it passes over the one going out. */
  into?: boolean;
  under?: boolean;
  /** The loop round a step that is now. */
  top?: boolean;
  /** Drawn first among its colours, where two strands touch. */
  seam?: boolean;
  /** The light on the ribbon starts after this point, or stops at it, where it lies under the other strand. */
  dark?: number;
  light?: number;
  fade?: number;
}
interface Section {
  pts: Point[];
  color: Paint;
  at: number;
  show: number;
  z: number;
  /** The last section, which goes under the ribbon coming in. */
  tuck: boolean;
  /** Only the first section of a closed loop keeps a hair of light round it. */
  first: boolean;
  /** A closed outline to fill (a section swelling under the pointer) instead of a line. */
  shape?: boolean;
}
export interface Knot extends Point {
  /** How far this step has come out of the loop, 0 to 1. */
  out: number;
  now: boolean;
  enter: Point;
  leave: Point;
}
export interface Stop {
  /** How far this stage is open, 0 to 1. */
  open: number;
  /** The loop's middle and radius. */
  c: Point;
  R: number;
  steps: Knot[];
}
export interface Scene {
  paths: Path[];
  sections: Section[];
  tails: { pts: Point[]; color: Paint; at: number }[];
  stops: Stop[];
  /** The length of it all, for drawing it in. */
  total: number;
}

/**
 * Everything to draw at one moment. `open[i]` is how far stage i is unrolled, and
 * `lift["1.2"]` how far that section answers the pointer.
 */
export function sceneOf(stages: LoopStage[], W: number, z: Size, open: number[], lift: Record<string, number> = {}): Scene {
  const paths: Path[] = [];
  const sections: Section[] = [];
  const tails: Scene["tails"] = [];
  const stops: Stop[] = [];
  const foot = z.cy + z.R;
  const over = stages.every((s) => s.steps.every((x) => x.state === "done"));
  const room = W - z.start - z.closed * stages.length;
  const last = stages.length - 1;
  const paint = (pts: Point[], o: Omit<Path, "pts">) => {
    if (pts.length > 1 && (o.into || lengthOf(pts) > 0.6)) paths.push({ pts, ...o });
  };

  let from: Point = { s: -z.sw * 2, y: z.cy + z.R * 0.35 };
  let X = z.start;
  let run = 0;
  const go = (a: Point, b: Point, color: LoopColor, lit: boolean, extra: Partial<Path> = {}) => {
    const pts = curve(a, b);
    paint(pts, { color: lit ? color : "track", at: run, ...extra });
    return lengthOf(pts);
  };

  // Over an empty column it still waves.
  if (z.start) {
    for (const to of [{ s: z.start * 0.36, y: foot }, { s: z.start * 0.8, y: z.cy + z.R * 0.46 }]) {
      run += go(from, to, "blue", begun(stages[0]));
      from = to;
    }
  }
  // The way into a stage is only behind the event once the stage before it is, whatever a team has already done.
  const reached = (i: number) => begun(stages[i]) && (i === 0 || stages[i - 1].steps.at(-1)!.state !== "later");
  stages.forEach((stage, i) => {
    const n = stage.steps.length;
    const o = open[i];
    const w = z.closed + o * room;
    const st = stage.steps;
    const colorOf = (k: number): Paint => (st[k].state === "later" ? "track" : COLOR[k]);
    const lit = reached(i);
    const mid = X + z.closed / 2;
    const first = X + mix(z.closed / 2, z.lead, smooth(o * 1.8));
    const end = X + w - z.tail;
    const places = n === 4 ? (stage.split ? z.split : i ? z.four : z.long) : st.map((_, k) => mix(0.16, 0.84, n > 1 ? k / (n - 1) : 0.5));
    const spots = places.map((f) => mix(first, end, f));
    // The loop rolls from its own place to the last step, laying the ribbon as it goes.
    const wheel = mix(mid, spots[n - 1], o);
    let eaten = 0;
    spots.reduce((prev, at) => {
      if (o) eaten += clamp((wheel - prev) / Math.max(1, at - prev));
      return Math.max(prev, at);
    }, first);
    if (o >= 1) eaten = n;
    // The height the loop stands at as it goes.
    const base = mix(foot, z.cy + (stage.split ? 0 : z.sway), smooth(o));

    const k = st.map((one, j): Knot => {
      const s = Math.min(spots[j], wheel);
      const out = o >= 1 ? 1 : smooth((wheel - spots[j]) / 80 + smooth((o - 0.8) / 0.2));
      const up = stage.split ? [-z.fork, z.fork, z.sway, -z.sway][j] : j % 2 ? z.sway : -z.sway;
      const now = one.state === "now";
      const y = mix(base, z.cy + up, out);
      return {
        s,
        y,
        out,
        now,
        enter: { s: s + (now ? 2 * out : 0), y: y + (now ? (z.r - 1) * out : 0) },
        leave: { s: s + (now ? z.r * 0.55 * out : 0), y: y + (now ? (z.r + z.sw * 0.55) * out : 0) },
      };
    });
    /** Round a step that is now: an empty turn, then its colour three quarters of the way. */
    const loopAt = (j: number, at: number) => {
      const v = k[j];
      const grown = smooth((v.out - 0.4) / 0.6);
      if (!v.now || grown < 0.04) return;
      const a = { s: v.s - z.r, y: v.y };
      const b = v.leave;
      paint(bezier(a, { s: a.s, y: v.y + z.r * 0.62 }, { s: v.s - z.r * 0.34, y: b.y }, b, 14), { color: "track", at: 0, under: true, fade: grown });
      paint(arc(v, z.r, 0, 270 * grown), { color: st[j].tone ?? "blue", at, top: true });
    };

    const under = i > 0 && open[i - 1] > 0.001;
    if (o <= 0.001) {
      const into = { s: mid, y: foot };
      run += go(from, into, "blue", lit, { into: true });
      from = into;
    } else if (stage.split) {
      const gate = { s: mix(mid, first - z.gate, smooth(o * 1.6)), y: mix(foot, z.cy, smooth(o * 1.6)) };
      run += go(from, gate, "blue", lit, { under });
      // The two teams work side by side. Their strands meet before the announcement, which waits for both.
      const low = leave(gate, k[1].enter);
      const clear = Math.max(0, low.findIndex((q) => q.y - gate.y > z.sw * 0.75));
      const join = { s: k[2].enter.s - z.join * k[2].out, y: z.phone ? k[2].enter.y : mix(k[2].enter.y, z.cy + z.sway * 0.4, k[2].out) };
      const t1 = run + lengthOf(low);
      paint(low, { color: colorOf(1), at: run, seam: true, dark: clear });
      loopAt(1, t1);
      const t0 = run + go(gate, k[0].enter, COLOR[0], st[0].state !== "later");
      loopAt(0, t0);
      // A team that is done has its strand run on to the meeting point, where it waits for the other.
      const meet = (j: number) => leave(join, k[j].leave, 0.3, 0.5).reverse();
      const [m0, m1] = [meet(0), meet(1)];
      paint(m1, { color: st[1].state === "done" ? COLOR[1] : "track", at: t1, seam: true, light: m1.findIndex((q) => q.y - join.y < z.sw * 0.75) });
      paint(m0, { color: st[0].state === "done" ? COLOR[0] : "track", at: t0 });
      run = Math.max(t0 + lengthOf(m0), t1 + lengthOf(m1));
      run += go(join, k[2].enter, COLOR[2], st[2].state !== "later");
      loopAt(2, run);
      run += go(k[2].leave, k[3].enter, COLOR[3], st[3].state !== "later");
      loopAt(3, run);
      from = k[3].leave;
    } else {
      k.forEach((v, j) => {
        run += go(from, v.enter, COLOR[j], st[j].state !== "later", { under: !j && under });
        loopAt(j, run);
        from = v.leave;
      });
    }

    // The loop itself: one section a step, fewer as it unrolls.
    const R = z.R * mix(1, 0.86, o);
    const show = 1 - smooth((o - 0.82) / 0.18);
    const c = { s: wheel, y: base - R };
    if (show > 0.02) {
      const each = TURN / n;
      const gap = z.gap / R / RAD / 2;
      const turn = (n - eaten) * each;
      st.forEach((one, j) => {
        const a = Math.max(j, eaten);
        if (j + 1 - a < 0.02) return;
        const tuck = j === n - 1;
        // The first section runs straight on from the ribbon; the others keep a thin gap.
        const A = (a - eaten) * each + (a === eaten ? -0.03 / RAD : gap);
        const B = (j + 1 - eaten) * each + (tuck ? TUCK : -gap);
        if (B <= A) return;
        const h = lift[`${i}.${j}`] ?? 0;
        const color: Paint = one.state === "now" ? (one.tone ?? "blue") : colorOf(j);
        const pts = arc(c, R, A, B);
        sections.push({ pts, color: "track", at: 0, show, z: h, tuck, first: !j && o < 0.001 });
        if (color !== "track") sections.push({ pts, color, at: run, show, z: h, tuck, first: false });
        if (h >= 0.02) {
          // One shape, swelling from the ribbon's own width and back, so there is no step in it.
          const outer: Point[] = [];
          const inner: Point[] = [];
          for (let q = 0; q <= 24; q++) {
            const at = mix(A + (a === eaten ? 32 : 0), B, q / 24);
            const f = h * (a === eaten ? smooth((at - 33) / 30) : 1) * (tuck ? smooth((TURN - 6 - at) / 26) : 1);
            const half = (z.sw * (1 + f * 0.36)) / 2;
            outer.push(arc(c, R + f * z.sw * 0.2 + half, at, at)[0]);
            inner.unshift(arc(c, R + f * z.sw * 0.2 - half, at, at)[0]);
          }
          sections.push({ pts: [...outer, ...inner], shape: true, color, at: 0, show, z: h + 0.01, tuck, first: false });
        }
        run += color === "track" ? 0 : lengthOf(pts) * 0.6;
      });
      // Out of the loop: from the end of the last section, down and under the ribbon coming in.
      const whole = 1 - smooth(o * 12);
      const T = (turn + TUCK - 1) * RAD;
      const e = arc(c, R, turn + TUCK - 1, turn + TUCK - 1)[0];
      const out = { s: mix(c.s, c.s + R * 0.5, whole), y: base + z.sw * 0.62 * whole };
      const on = i < last ? reached(i + 1) : over;
      const reach = R * 0.62 * 0.55;
      const tail = bezier(e, { s: e.s + Math.cos(T) * reach, y: e.y - Math.sin(T) * reach }, { s: out.s - R * 0.55, y: out.y }, out, 14);
      if (whole > 0.02) tails.push({ pts: cut(tail, lengthOf(tail) * whole), color: on ? "blue" : "track", at: run });
      if (on) run += lengthOf(tail);
      if (o < 0.98) from = { s: Math.max(out.s, from.s), y: out.y };
    }
    stops.push({ open: o, c, R, steps: k });

    // Between two closed loops the ribbon lifts and settles, so it never runs flat.
    X += w;
    if (i < last && open[i + 1] <= 0.001 && o < 0.999) {
      const crest = { s: mix(from.s, X + z.closed / 2, 0.52), y: z.cy + z.R * 0.46 };
      run += go(from, crest, "blue", reached(i + 1), { under: true });
      from = crest;
    }
  });
  paint(curve(from, { s: W + z.sw * 2, y: z.cy + z.R * 0.1 }), { color: over ? "blue" : "track", at: run, under: true });
  return { paths, sections, tails, stops, total: run + 200 };
}

/** The part of a closed loop that belongs to a step, for the pointer. */
export const sectionPath = (stop: Stop, j: number, n: number) => arc(stop.c, stop.R + 3, j * (TURN / n) + 2, (j + 1) * (TURN / n) - 2);

export const pathOf = (pts: Point[], W: number, rtl: boolean) => pts.map((q, i) => `${i ? "L" : "M"}${(rtl ? W - q.s : q.s).toFixed(1)} ${q.y.toFixed(1)}`).join("");

/** The scene as SVG, drawn in as far as `reveal`. `id` is unique to this drawing. */
export function svgOf(scene: Scene, W: number, z: Size, { id, rtl, reveal, glow }: { id: string; rtl: boolean; reveal: number; glow?: LoopColor }): string {
  const d = (pts: Point[]) => pathOf(pts, W, rtl);
  const ink = (color: Paint) => (color === "track" ? "var(--track)" : `var(--st-${color})`);
  const round = 'stroke-linecap="round" stroke-linejoin="round"';
  const flat = 'stroke-linecap="butt" stroke-linejoin="round"';
  const line = (pts: Point[], color: string, width: number, more = round) =>
    pts.length > 1 ? `<path d="${d(pts)}" fill="none" stroke="${color}" stroke-width="${width.toFixed(1)}" ${more}/>` : "";
  const shine = (pts: Point[]) => line(pts, "#fff", z.sw * 0.18, flat);
  const faded = (show: number) => (show < 1 ? ` opacity="${show.toFixed(2)}"` : "");

  let track = "";
  let under = "";
  let over = "";
  let light = "";
  let rings = "";
  let quiet = "";
  let inTrack = "";
  let inOver = "";
  let holes = "";
  for (const q of scene.paths) {
    const all = lengthOf(q.pts);
    if (q.into) {
      // Where the ribbon crosses itself the one coming in is on top, with a hair of light round it.
      holes += line(q.pts, "#000", z.sw + z.gap * 1.3, flat);
      if (q.color === "track") inTrack += line(q.pts, ink("track"), z.sw);
      else {
        inOver += line(cut(q.pts, reveal - q.at), ink(q.color), z.sw);
        light += shine(cut(q.pts, Math.min(reveal - q.at, all - z.sw * 0.4)));
      }
      continue;
    }
    if (q.color === "track") {
      track += line(q.pts, ink("track"), z.sw, round + (q.fade != null ? faded(q.fade) : ""));
      continue;
    }
    const pts = cut(q.pts, reveal - q.at);
    const short = all < z.sw;
    const drawn = line(pts, ink(q.color), z.sw, short ? flat : round);
    if (q.top) rings += drawn;
    else if (q.under) under += drawn;
    else over = q.seam ? drawn + over : over + drawn;
    if (!q.top && !short) light += shine(q.dark ? pts.slice(q.dark) : q.light && q.light > 0 ? pts.slice(0, q.light) : pts);
  }
  for (const q of scene.tails) {
    track += line(q.pts, ink("track"), z.sw, flat);
    if (q.color !== "track") under += line(cut(q.pts, reveal - q.at), ink(q.color), z.sw, flat);
  }
  for (const q of [...scene.sections].sort((a, b) => a.z - b.z)) {
    if (q.shape) {
      const drawn = `<path d="${d(q.pts)}Z" fill="${ink(q.color)}"${faded(q.show)}/>`;
      if (q.tuck) under += drawn;
      else rings += drawn;
    } else if (q.color === "track") {
      if (q.first) holes += line(q.pts, "#000", z.sw + z.gap * 1.3);
      const drawn = line(q.pts, ink("track"), z.sw, flat + faded(q.show));
      if (q.tuck) track += drawn;
      else quiet += drawn;
    } else {
      const drawn = line(cut(q.pts, (reveal - q.at) * 0.9), ink(q.color), z.sw, flat + faded(q.show));
      if (q.tuck) under += drawn;
      else rings += drawn;
    }
  }
  const shadow = glow ? ` style="filter:drop-shadow(0 ${z.sw / 2}px ${z.sw * 0.7}px color-mix(in srgb, var(--st-${glow}) var(--st-glow), transparent))"` : "";
  const area = `x="-40" y="-40" width="${W + 80}" height="${z.H + 80}"`;
  return (
    `<defs><mask id="${id}" maskUnits="userSpaceOnUse" ${area}><rect ${area} fill="#fff"/>${holes}</mask></defs>` +
    `<g mask="url(#${id})">${track}</g>${quiet}${inTrack}` +
    `<g${shadow}><g mask="url(#${id})">${under}${over}</g>${inOver}${rings}<g transform="translate(0 ${-z.sw * 0.22})" stroke-opacity=".38">${light}</g></g>`
  );
}
