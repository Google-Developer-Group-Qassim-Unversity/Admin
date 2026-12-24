import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { daysText, isApart, stretches, tapDay } from "../lib/days.ts";

const feb = (...days: number[]) => days.map((d) => `2027-02-${String(d).padStart(2, "0")}`);
const free = () => true;

test("two taps book everything between them", () => {
  assert.deepEqual(tapDay([], feb(7)[0], 4, free), feb(7));
  assert.deepEqual(tapDay(feb(7), feb(9)[0], 4, free), feb(7, 8, 9));
  assert.deepEqual(tapDay(feb(9), feb(7)[0], 4, free), feb(7, 8, 9));
});

test("tapping a picked day leaves out only that day", () => {
  assert.deepEqual(tapDay(feb(7, 8, 9), feb(8)[0], 4, free), feb(7, 9));
  assert.deepEqual(tapDay(feb(7), feb(7)[0], 4, free), []);
});

test("a taken or closed day between is skipped, not refused", () => {
  assert.deepEqual(tapDay(feb(7), feb(9)[0], 4, (d) => d !== feb(8)[0]), feb(7, 9));
});

test("past the limit of days in a row, a tap adds only its own day", () => {
  assert.deepEqual(tapDay(feb(7), feb(20)[0], 4, free), feb(7, 20));
  assert.deepEqual(tapDay(feb(7, 20), feb(22)[0], 4, free), feb(7, 20, 22));
  assert.equal(tapDay(feb(7, 9, 11, 13), feb(15)[0], 4, free), null);
  assert.deepEqual(tapDay(feb(1), feb(20)[0], null, free)?.length, 20);
});

test("days apart never read as a range over the free day", () => {
  assert.deepEqual(stretches(feb(7, 8, 11)), [feb(7, 8), feb(11, 11)]);
  assert.equal(isApart(feb(7, 8)), false);
  assert.equal(isApart(feb(7, 9)), true);
  const ar = "ar-SA-u-ca-gregory-nu-latn";
  assert.equal(daysText(feb(7, 9), ar), "7 و9 فبراير");
  assert.equal(daysText(feb(7, 9), ar, { weekdays: true }), "الأحد 7 والثلاثاء 9 فبراير");
  assert.equal(daysText(feb(7, 9, 12, 14), ar, { weekdays: true }), "7 و9 و12 و14 فبراير");
  assert.equal(daysText(["2027-02-28", "2027-03-02"], ar), "28 فبراير و2 مارس");
  assert.equal(daysText(feb(7, 9, 11), "en-GB"), "7, 9 and 11 Feb");
  assert.match(daysText(feb(7, 8, 9), "en-GB"), /^7\s?–\s?9 Feb$/);
});
