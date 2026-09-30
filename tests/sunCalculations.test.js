import assert from "node:assert/strict";
import test from "node:test";
import { formatTime } from "../src/utils/sunCalculations.js";

test("the timeline rounds minutes across an hour boundary", () => {
  assert.equal(formatTime(10.999), "11:00");
  assert.equal(formatTime(23.999), "24:00");
  assert.equal(formatTime(8.5), "08:30");
});
