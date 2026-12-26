import assert from "node:assert/strict";
import test from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { between, drawRibbon, openLayout, rowLayout } from "../lib/ribbon.ts";
import type { Line } from "../lib/journey";

const MADE: Line = {
  event: "done", design_brief: "done", logistics_brief: "done", send: "done",
  design: "done", media: "theirs", logistics: "done", publish: "later",
  applicants: "later", attendance: "later", points: "later", wrap: "later",
};

test("the ribbon splits between the request and publishing, and each track is painted on its own", () => {
  const { strands, loops } = drawRibbon(MADE, rowLayout(MADE, 480, 56), 5, 1.5);
  const of = (key: string) => strands.find((s) => s.key === key)!;
  assert.deepEqual(strands.map((s) => s.key), ["request", "make", "place", "event"]);
  assert.ok(of("make").done && of("make").rest, "Media still has it");
  assert.ok(of("place").done && !of("place").rest, "Logistics is finished");
  assert.equal(of("event").done, "", "nothing past the meeting point is painted until both are in");
  assert.deepEqual(loops.map((l) => l.step), ["media"]);
});

test("both tracks loop when both teams are working", () => {
  const { loops } = drawRibbon({ ...MADE, logistics: "theirs" }, openLayout(MADE, "teams", 1100), 12, 4);
  assert.deepEqual(loops.map((l) => l.step), ["media", "logistics"]);
});

test("an event made without the teams is one ribbon, its later steps under the same head", () => {
  const line: Line = { event: "done", publish: "mine", applicants: "later", attendance: "later", points: "later", wrap: "later" };
  const layout = rowLayout(line, 480, 56);
  assert.deepEqual(drawRibbon(line, layout, 5, 1.5).strands.map((s) => s.key), ["all"]);
  assert.equal(layout.spans.event!.x, rowLayout(MADE, 480, 56).spans.event!.x);
});

test("stretching to another group stays drawable all the way, on a phone too", () => {
  for (const width of [340, 1100]) {
    const [a, b] = [openLayout(MADE, "request", width), openLayout(MADE, "teams", width)];
    for (const k of [0, 0.4, 1]) {
      for (const s of drawRibbon(MADE, between(a, b, k), 12, 4).strands) assert.doesNotMatch(s.done + s.rest, /NaN|undefined/);
    }
  }
});
