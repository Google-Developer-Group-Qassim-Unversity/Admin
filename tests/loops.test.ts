import assert from "node:assert/strict";
import { test } from "node:test";

import type { LoopStage } from "../lib/loops";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { rowSize, sceneOf, sizeOf, svgOf } from "../lib/loops.ts";

const steps = (...states: ("done" | "now" | "later")[]) => states.map((state) => ({ state, ...(state === "now" ? { tone: "yellow" as const } : {}) }));
const STAGES: LoopStage[] = [
  { steps: steps("done", "done", "done", "done") },
  { steps: steps("done", "now", "later", "later"), split: true },
  { steps: steps("later", "later", "later", "later") },
];
const SHORT: LoopStage[] = [{ steps: steps("done", "now") }, { steps: steps("later", "later", "later", "later") }];

test("every step has a place inside the drawing, whichever stage is open", () => {
  for (const stages of [STAGES, SHORT])
    for (const width of [320, 358, 700, 1100])
      for (let i = 0; i < stages.length; i++) {
        const z = sizeOf(width, stages[i].split ? 1 : 0);
        const scene = sceneOf(stages, width, z, stages.map((_, k) => (k === i ? 1 : 0)));
        assert.equal(scene.stops.length, stages.length);
        assert.equal(scene.stops[i].steps.length, stages[i].steps.length);
        for (const knot of scene.stops[i].steps) {
          assert.ok(knot.s >= 0 && knot.s <= width, `${width}: ${knot.s}`);
          assert.ok(knot.y >= 0 && knot.y <= z.H, `${width}: ${knot.y} of ${z.H}`);
        }
        assert.doesNotMatch(svgOf(scene, width, z, { id: "t", rtl: true, reveal: 1 }), /NaN|undefined|Infinity/);
      }
});

test("the steps of an open stage follow each other, and the side-by-side pair stands apart", () => {
  const z = sizeOf(1100, 1);
  const [design, logistics, media, publish] = sceneOf(STAGES, 1100, z, [0, 1, 0]).stops[1].steps;
  assert.ok(Math.abs(design.y - logistics.y) > 20);
  assert.ok(Math.max(design.s, logistics.s) < media.s && media.s < publish.s);
  assert.ok(Math.abs(media.y - publish.y) < Math.abs(design.y - logistics.y) / 2, "one line again from the announcement on");
});

test("a row's loops stand at the same place whether the event has two stages or three", () => {
  const last = (stages: LoopStage[]) => {
    const z = rowSize(360, 44, stages.length);
    return sceneOf(stages, 360, z, stages.map(() => 0)).stops.at(-1)!.c.s;
  };
  assert.ok(Math.abs(last(STAGES) - last(SHORT)) < 2);
});
