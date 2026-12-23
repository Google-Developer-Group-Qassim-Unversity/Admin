import test from "node:test";
import assert from "node:assert/strict";

// @ts-expect-error Node's strip-types runner requires the source extension.
import { isAllOnlineDayModes, isEventFormOfficialAllowed, isOfficialAllOnlineConflict, pipelineOfficialBlockReason } from "../lib/official-event.ts";

test("isAllOnlineDayModes flags all-online schedules and allows hybrid or empty schedules", () => {
  assert.equal(isAllOnlineDayModes(null), false);
  assert.equal(isAllOnlineDayModes({}), false);
  assert.equal(isAllOnlineDayModes({ "2026-10-01": "online" }, ["2026-10-01"]), true);
  assert.equal(
    isAllOnlineDayModes({ "2026-10-01": "online", "2026-10-02": "online" }, ["2026-10-01", "2026-10-02"]),
    true,
  );
  assert.equal(
    isAllOnlineDayModes({ "2026-10-01": "on_site", "2026-10-02": "online" }, ["2026-10-01", "2026-10-02"]),
    false,
  );
  // Ignores stale modes outside the current booked date range
  assert.equal(
    isAllOnlineDayModes({ "2026-09-20": "on_site", "2026-10-01": "online" }, ["2026-10-01"]),
    true,
  );
});

test("pipelineOfficialBlockReason blocks outside-university and all-online requests, allowing hybrid inside", () => {
  assert.equal(
    pipelineOfficialBlockReason({
      locationScope: "outside",
      dayModes: { "2026-10-01": "on_site" },
      days: ["2026-10-01"],
    }),
    "outside",
  );
  assert.equal(
    pipelineOfficialBlockReason({
      locationScope: "inside",
      dayModes: { "2026-10-01": "online", "2026-10-02": "online" },
      days: ["2026-10-01", "2026-10-02"],
    }),
    "all_online",
  );
  assert.equal(
    pipelineOfficialBlockReason({
      locationScope: "inside",
      dayModes: { "2026-10-01": "on_site", "2026-10-02": "online" },
      days: ["2026-10-01", "2026-10-02"],
    }),
    null,
  );
  assert.equal(
    pipelineOfficialBlockReason({
      locationScope: null,
      dayModes: null,
      days: [],
    }),
    null,
  );
});

test("isOfficialAllOnlineConflict flags only official requests whose schedule is all online", () => {
  assert.equal(isOfficialAllOnlineConflict(true, { "2026-10-01": "online" }, ["2026-10-01"]), true);
  assert.equal(isOfficialAllOnlineConflict(false, { "2026-10-01": "online" }, ["2026-10-01"]), false);
  assert.equal(
    isOfficialAllOnlineConflict(true, { "2026-10-01": "on_site", "2026-10-02": "online" }, ["2026-10-01", "2026-10-02"]),
    false,
  );
});

test("isEventFormOfficialAllowed permits only on-site events", () => {
  assert.equal(isEventFormOfficialAllowed("on-site"), true);
  assert.equal(isEventFormOfficialAllowed("online"), false);
});
