import assert from "node:assert/strict";
import { test } from "node:test";

// @ts-expect-error Node's strip-types runner requires the source extension.
import { mainHue } from "../lib/poster-color.ts";

const picture = (...parts: [count: number, rgb: [number, number, number]][]) =>
  parts.flatMap(([count, rgb]) => Array.from({ length: count }, () => [...rgb, 255]).flat());
const near = (hue: number | null, want: number) => hue !== null && Math.abs(((hue - want + 540) % 360) - 180) < 12;

test("a poster lends the hue most of its colour has", () => {
  assert.ok(near(mainHue(picture([80, [255, 255, 255]], [20, [66, 133, 244]])), 260));
  assert.ok(near(mainHue(picture([60, [15, 157, 88]], [10, [219, 68, 55]])), 157));
});

test("a poster of black, white, grey or brown lends none", () => {
  assert.equal(mainHue(picture([50, [255, 255, 255]], [30, [20, 20, 20]], [20, [128, 128, 128]])), null);
  assert.equal(mainHue(picture([100, [120, 82, 50]])), null);
  assert.equal(mainHue(picture([100, [224, 190, 160]])), null);
  assert.equal(mainHue([]), null);
});

test("a red on both sides of zero degrees stays red", () => {
  const hue = mainHue(picture([50, [230, 30, 90]], [50, [230, 40, 60]]));
  assert.ok(hue !== null && (hue < 35 || hue > 345), String(hue));
});
