import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateDryingRate,
  calculateDryingProgress,
  calculateEffectiveSunMinutes,
  estimateDryingTime,
  determineStatus,
} from "../src/utils/dryingScience.js";

const sunny = {
  temperature: 28,
  humidity: 60,
  uvIndex: 9,
  windSpeed: 1,
  inDirectSun: true,
};

for (const [name, conditions] of [
  ["sunlight", sunny],
  ["shade", { ...sunny, inDirectSun: false }],
  ["strong wind", { ...sunny, windSpeed: 3 }],
]) {
  test(`progress agrees with the displayed estimate in ${name}`, () => {
    const duration = estimateDryingTime("mixed", conditions);
    const effective = calculateEffectiveSunMinutes(duration, conditions);
    assert.ok(
      calculateDryingProgress(effective, "mixed") > 99,
      "the estimated duration should produce a dry load, allowing for rounding",
    );
    const halfway = calculateEffectiveSunMinutes(duration / 2, conditions);
    assert.ok(
      Math.abs(calculateDryingProgress(halfway, "mixed") - 50) < 1,
      "half the estimated duration should produce half the progress",
    );
  });
}

test("shade dries more slowly but still accumulates effective time", () => {
  const shade = { ...sunny, inDirectSun: false };
  assert.ok(calculateEffectiveSunMinutes(60, shade) > 0);
  assert.ok(calculateDryingRate(shade) < calculateDryingRate(sunny));
});

test("accumulated progress grows when conditions change", () => {
  const effective = calculateEffectiveSunMinutes(60, sunny);
  const before = calculateDryingProgress(effective);
  const after = calculateDryingProgress(
    effective + calculateEffectiveSunMinutes(10, { ...sunny, windSpeed: 3 }),
  );
  assert.ok(after > before);
  assert.ok(after < 100);
});

test("progress uses fabric baselines and stays between zero and 100", () => {
  assert.equal(calculateDryingProgress(60, "mixed"), 50);
  assert.equal(calculateDryingProgress(60, "heavy"), 25);
  assert.equal(calculateDryingProgress(60, "unknown"), 50);
  assert.equal(calculateDryingProgress(-10), 0);
  assert.equal(calculateDryingProgress(500), 100);
});

test("a load that finishes in shade is still ready", () => {
  assert.equal(
    determineStatus({ dryProgress: 100, inDirectSun: false }),
    "done",
  );
  assert.equal(
    determineStatus({ dryProgress: 50, inDirectSun: false }),
    "noSun",
  );
});
