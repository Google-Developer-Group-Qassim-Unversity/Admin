import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { defaultMonthlySelection, rankWithTies } from "../lib/monthly-best.ts";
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

test("rankWithTies handles an empty list", () => {
  assert.deepEqual(rankWithTies([]), []);
});

test("defaultMonthlySelection picks the latest month with points", () => {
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
    empty("2026-11"),
    empty("2026-12"),
  ];

  assert.equal(
    defaultMonthlySelection(breakdown, ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]),
    "2026-10",
  );
});

test("defaultMonthlySelection falls back to the last semester month when no month has points", () => {
  const breakdown: MonthlyBestEntry[] = [
    { month: "2026-08", top_members: [], top_departments: { administrative: [], practical: [] } },
    { month: "2026-09", top_members: [], top_departments: { administrative: [], practical: [] } },
  ];

  assert.equal(defaultMonthlySelection(breakdown, ["2026-08", "2026-09"]), "2026-09");
  assert.equal(defaultMonthlySelection([], []), "");
});
