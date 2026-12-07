import assert from "node:assert/strict";
import test from "node:test";
import {
  formatIsoWeekLabel,
  getIsoWeekKeyFromDateKey,
  getIsoWeekKeyInTimeZone,
  getNextIsoWeekKey,
  getPreviousIsoWeekKey,
  getWorkoutLogLookupWindow,
} from "./date.ts";

test("limits workout log reads to the current local day", () => {
  const window = getWorkoutLogLookupWindow(new Date("2026-07-28T18:00:00.000Z"), "Asia/Bangkok");

  assert.equal(window.gte.toISOString(), "2026-07-28T17:00:00.000Z");
  assert.equal(window.lt.toISOString(), "2026-07-29T17:00:00.000Z");
});

test("keeps the lookup window aligned to a negative UTC offset", () => {
  const window = getWorkoutLogLookupWindow(new Date("2026-07-28T12:00:00.000Z"), "America/New_York");

  assert.equal(window.gte.toISOString(), "2026-07-28T04:00:00.000Z");
  assert.equal(window.lt.toISOString(), "2026-07-29T04:00:00.000Z");
});

test("computes ISO week keys across Sundays, year boundaries, and timezones", () => {
  assert.equal(getIsoWeekKeyFromDateKey("2026-12-07"), "2026-W50");
  assert.equal(getIsoWeekKeyFromDateKey("2026-12-13"), "2026-W50");
  assert.equal(getIsoWeekKeyFromDateKey("2026-12-14"), "2026-W51");
  assert.equal(getIsoWeekKeyFromDateKey("2025-12-29"), "2026-W01");
  assert.equal(getIsoWeekKeyFromDateKey("2026-01-01"), "2026-W01");

  // Sunday 2026-12-13 23:30 UTC is already Monday 2026-12-14 06:30 in Asia/Bangkok
  assert.equal(getIsoWeekKeyInTimeZone(new Date("2026-12-13T23:30:00.000Z"), "Asia/Bangkok"), "2026-W51");
  assert.equal(getIsoWeekKeyInTimeZone(new Date("2026-12-13T23:30:00.000Z"), "UTC"), "2026-W50");

  assert.equal(getNextIsoWeekKey("2026-W52"), "2026-W53");
  assert.equal(getNextIsoWeekKey("2026-W53"), "2027-W01");
  assert.equal(getPreviousIsoWeekKey("2026-W01"), "2025-W52");
  assert.equal(formatIsoWeekLabel("2026-W50"), "Tuần 50/2026");
});
