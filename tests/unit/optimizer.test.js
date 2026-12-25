import test from "node:test";
import assert from "node:assert/strict";
import { joint, optimize } from "../../simulation/algorithms/optimizer.js";
test("Joint matching reserves scarce capability and protects coverage", () => {
  const units = [
    { name: "first", times: [60] },
    { name: "other", times: [500] },
  ];
  const batch = joint(
    units,
    [
      { slots: 1, times: [10, 20] },
      { slots: 1, times: [40, null] },
    ],
    [2],
  );
  assert.deepEqual(
    batch.pairs.map((p) => p.i),
    [1, 0],
  );
  assert.equal(
    joint(units, [{ slots: 1, times: [10, 20] }], [2]).pairs[0].i,
    1,
  );
  assert.equal(
    joint(units, [{ slots: 1, times: [10, 20] }], [0]).pairs[0].i,
    0,
  );
});
test("Placement trades empty travel for demand and respects caps and gaps", () => {
  const u = {
    name: "one",
    moves: 0,
    times: [50, 500],
    options: [
      { site: 2, times: [400, 100], meters: 1000, seconds: 200 },
      { site: 3, times: [900, 100], meters: 1, seconds: 1 },
    ],
  };
  assert.equal(optimize([u], [1, 3]).moves[0].site, 2);
  assert.equal(optimize([u], [1, 1.01]).moves.length, 0);
  assert.equal(optimize([{ ...u, moves: 2 }], [1, 3]).moves.length, 0);
  const blocked = optimize([{ ...u, fixed: 3 }], [1, 3]);
  assert.equal(blocked.feasible, false);
  assert.deepEqual(blocked.before, blocked.after);
});
