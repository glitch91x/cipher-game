import test from "node:test";
import assert from "node:assert/strict";

import {
  formatCountdown,
  formatDateUTC,
  formatDuration,
  formatDurationLong,
  initials,
  pad2,
} from "../lib/format.js";

test("countdown formatting rounds up and clamps at zero", () => {
  assert.equal(formatCountdown(0), "00:00");
  assert.equal(formatCountdown(1), "00:01");
  assert.equal(formatCountdown(59_001), "01:00");
  assert.equal(formatCountdown(60_000), "01:00");
  assert.equal(formatCountdown(1_800_000), "30:00");
  assert.equal(formatCountdown(-500), "00:00");
});

test("duration formatting handles minutes and hours", () => {
  assert.equal(formatDuration(0), "00:00");
  assert.equal(formatDuration(65_000), "01:05");
  assert.equal(formatDuration(3_661_000), "1:01:01");
  assert.equal(formatDuration(null), "—");
  assert.equal(formatDurationLong(65_000), "1m 5s");
  assert.equal(formatDurationLong(3_600_000), "1h");
});

test("UTC dates are formatted consistently", () => {
  assert.equal(formatDateUTC("2026-11-24T14:32:00.000Z"), "24 NOV 2026 14:32");
  assert.equal(formatDateUTC(null), "—");
  assert.equal(formatDateUTC("not-a-date"), "—");
});

test("small helpers pad and initialise", () => {
  assert.equal(pad2(3), "03");
  assert.equal(pad2(-1), "00");
  assert.equal(initials("maya"), "M");
  assert.equal(initials("  "), "?");
});
