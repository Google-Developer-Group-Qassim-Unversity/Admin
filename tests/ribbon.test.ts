import assert from "node:assert/strict";
import test from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { between, drawRibbon, openLayout, painted, rowLayout } from "../lib/ribbon.ts";
import type { Line } from "../lib/journey";

const MADE: Line = {
  event: "done", design_brief: "done", logistics_brief: "done", send: "done",
  design: "done", media: "theirs", logistics: "done", publish: "later",
  applicants: "later", attendance: "later", points: "later", wrap: "later",
};

test("the ribbon splits between the request and publishing, and each track is painted on its own", () => {
  const { strands, loops } = drawRibbon(MADE, rowLayout(MADE, 480, 56), 6);
  const of = (key: string) => strands.find((s) => s.key === key)!;
  assert.deepEqual(strands.map((s) => s.key), ["make", "place", "request", "event"]);
  assert.ok(of("make").done && of("make").rest, "Media still has it");
  assert.ok(of("place").done && of("place").rest, "Logistics is finished, and waits before the join");
  assert.equal(of("event").done, "", "nothing past the meeting point is painted until both are in");
  assert.deepEqual(loops.map((l) => l.step), ["media"]);
});

test("both tracks loop when both teams are working", () => {
  const { loops } = drawRibbon({ ...MADE, logistics: "theirs" }, openLayout(MADE, "teams", 1100), 12);
  assert.deepEqual(loops.map((l) => l.step), ["media", "logistics"]);
});

test("an event made without the teams goes through no tracks, its later steps under the same head", () => {
  const line: Line = { event: "done", publish: "mine", applicants: "later", attendance: "later", points: "later", wrap: "later" };
  const layout = rowLayout(line, 480, 56);
  assert.deepEqual(drawRibbon(line, layout, 6).strands.map((s) => s.key), ["event", "request"]);
  assert.equal(layout.spans.event!.x, rowLayout(MADE, 480, 56).spans.event!.x);
});

test("stretching to another group stays drawable all the way, on a phone too", () => {
  for (const width of [340, 1100]) {
    const [a, b] = [openLayout(MADE, "request", width), openLayout(MADE, "teams", width)];
    for (const k of [0, 0.4, 1]) {
      for (const s of drawRibbon(MADE, between(a, b, k), 12).strands) assert.doesNotMatch(s.done + s.rest, /NaN|undefined/);
    }
  }
});

test("a step done before the paint gets to it is not shown as reached", () => {
  const back: Line = { ...MADE, design_brief: "back", send: "later", design: "later", media: "later" };
  assert.deepEqual([...painted(back)], ["event"]);
  assert.ok(painted(MADE).has("logistics") && painted(MADE).has("design"));
});
