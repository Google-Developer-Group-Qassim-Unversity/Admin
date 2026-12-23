import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { defaultMonthlySelection, rankWithTies, topRankedWithTies } from "../lib/monthly-best.ts";
import type { MonthlyBestEntry } from "../lib/api-types";

test("rankWithTies assigns shared ranks to tied scores and skips subsequent ranks", () => {
  const ranked = rankWithTies([
    { id: 1, total_points: 46 },
    { id: 2, total_points: 41 },
    { id: 3, total_points: 41 },
    { id: 4, total_points: 41 },
    { id: 5, total_points: 35 },
  ]);

  assert.deepEqual(
    ranked.map((r) => [r.id, r.rank]),
    [
      [1, 1],
      [2, 2],
      [3, 2],
      [4, 2],
      [5, 5],
    ],
  );
});

test("topRankedWithTies keeps every entry tied at the cutoff rank", () => {
  const items = [
    { id: 1, total_points: 50 },
    { id: 2, total_points: 40 },
    { id: 3, total_points: 40 },
    { id: 4, total_points: 30 },
    { id: 5, total_points: 20 },
    { id: 6, total_points: 20 },
    { id: 7, total_points: 20 },
    { id: 8, total_points: 10 },
  ];

  // Cutoff 5 includes all three entries tied at rank #5 (ids 5, 6, 7), dropping rank #8.
  assert.deepEqual(
    topRankedWithTies(items, 5).map((r) => [r.id, r.rank]),
    [
      [1, 1],
      [2, 2],
      [3, 2],
      [4, 4],
      [5, 5],
      [6, 5],
      [7, 5],
    ],
  );

  // Cutoff 2 includes both entries tied at rank #2, dropping rank #4.
  assert.deepEqual(
    topRankedWithTies(items, 2).map((r) => [r.id, r.rank]),
    [
      [1, 1],
      [2, 2],
      [3, 2],
    ],
  );
});

test("rankWithTies handles an empty list", () => {
  assert.deepEqual(rankWithTies([]), []);
  assert.deepEqual(topRankedWithTies([], 10), []);
});

test("defaultMonthlySelection picks the latest non-future month with points", () => {
  const empty = (month: string): MonthlyBestEntry => ({
    month,
    top_members: [],
    top_departments: { administrative: [], practical: [] },
  });
  const breakdown: MonthlyBestEntry[] = [
    empty("2026-08"),
    {
      month: "2026-09",
      top_members: [{ member_id: 1, member_name: "A", total_points: 10 }],
      top_departments: { administrative: [], practical: [] },
    },
    {
      month: "2026-10",
      top_members: [],
      top_departments: {
        administrative: [
          {
            department_id: 1,
            department_name: "Dev",
            ar_department_name: "التطوير",
            department_type: "administrative",
            total_points: 20,
          },
        ],
        practical: [],
      },
    },
    {
      month: "2027-01",
      top_members: [],
      top_departments: {
        administrative: [
          {
            department_id: 1,
            department_name: "Dev",
            ar_department_name: "التطوير",
            department_type: "administrative",
            total_points: 5,
          },
        ],
        practical: [],
      },
    },
  ];

  // With currentMonth 2026-12, skips the future 2027-01 entry even though it has department points.
  assert.equal(
    defaultMonthlySelection(breakdown, ["2026-08", "2026-09", "2026-10", "2026-12", "2027-01"], "2026-12"),
    "2026-10",
  );
});

test("defaultMonthlySelection falls back to the latest non-future month when no month has points", () => {
  const breakdown: MonthlyBestEntry[] = [
    { month: "2026-08", top_members: [], top_departments: { administrative: [], practical: [] } },
    { month: "2026-09", top_members: [], top_departments: { administrative: [], practical: [] } },
    { month: "2027-01", top_members: [], top_departments: { administrative: [], practical: [] } },
  ];

  assert.equal(defaultMonthlySelection(breakdown, ["2026-08", "2026-09", "2027-01"], "2026-12"), "2026-09");
  assert.equal(defaultMonthlySelection([], [], "2026-12"), "");
});
