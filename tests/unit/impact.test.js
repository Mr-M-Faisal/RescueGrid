import test from "node:test";
import assert from "node:assert/strict";
import { compare, nextDemand } from "../../backend/src/services/impact.js";
const unit = (name, seconds, area = "Citywide") => ({
  name,
  trip: seconds ? { seconds } : null,
  blocked: [],
  area,
});
const roads = (...seconds) =>
  seconds.map((n) => ({ times: Array(10).fill(n) }));
const weights = Array(10).fill(0.5);
test("Coverage favors a small detour, never an unavailable or excessive one", () => {
  const run = (seconds) =>
    compare([unit("A", 100), unit("B", seconds)], roads(360, 721), weights);
  const result = run(145);
  assert.equal(result.balanced, "B");
  assert.equal(result.choices.A.risk, 5);
  assert.equal(result.choices.A.gaps.length, 10);
  assert.equal(result.choices.B.lost.length, 0);
  assert.equal(run(191).balanced, "A");
  assert.equal(run(null).balanced, "A");
});
test("Coverage honors provider borders, missing forecasts and tied times", () => {
  const result = compare(
    [unit("A", 100, "West"), unit("B", 120, "East")],
    roads(200, 200),
    null,
  );
  assert.equal(result.balanced, null);
  assert.equal(result.choices.B.risk, null);
  assert.equal(result.choices.B.after[0], null);
  assert.equal(result.choices.B.after[1].unit, "A");
  assert.equal(nextDemand({}), null);
  const tied = compare(
    [unit("A", 90), unit("B", 90)],
    roads(180, 180),
    weights,
  );
  assert.equal(tied.choices.A.risk, 0);
  assert.equal(tied.balanced, "A");
});
