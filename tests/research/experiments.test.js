import { test } from "node:test";
import assert from "node:assert/strict";
import inputs from "../../simulation/fixtures/faisalabad.json" with { type: "json" };
import {
  experiment,
  shifted,
  paired,
} from "../../simulation/experiments/experiments.js";
import { scenario } from "../../simulation/experiments/study.js";
test("Shift changes only geography toward lower forecast demand", () => {
  const calls = scenario(7001),
    other = shifted(calls, inputs.forecast);
  assert.notDeepEqual(other, calls);
  other.forEach((c, i) => {
    const weights = inputs.forecast[Math.floor(c.minute / 60)];
    assert.deepEqual({ ...c, z: calls[i].z }, calls[i]);
    if (c.z !== calls[i].z) assert.ok(weights[c.z] < weights[calls[i].z]);
  });
  assert.deepEqual(paired([2, 2, 2]), { estimate: 2, low: 2, high: 2 });
});
test("Matched study reproduces the ordered assignments and relocation trace", () => {
  const { runs, traces, timings, evidence: e } = experiment(inputs);
  assert.equal(runs.length, 500);
  assert.equal(traces.length, 500);
  assert.equal(timings.length, 25);
  assert.ok(
    timings.every(
      (t) => t.batches > 0 && t.p99_ms >= t.p95_ms && t.p95_ms >= t.p50_ms,
    ),
  );
  assert.equal(
    e.trace,
    "ddef0bd9ca67bd14e2ca1554673bb223e7e312873c479c59cad08a217cd9d64c",
  );
  assert.equal(e.results[0].overlap, 2237);
  assert.equal(e.results.at(-1).changed, 2972);
  assert.equal(e.results[0].effects.DC.reached.estimate.toFixed(2), "3.58");
  assert.equal(
    e.results[0].effects.BA.overlapTimely.estimate.toFixed(2),
    "-1.50",
  );
  assert.deepEqual(e.duplicates, {
    tp: 311,
    fp: 159,
    tn: 341,
    fn: 189,
    lookalikes: 260,
    falseLinks: 141,
    precision: 311 / 470,
    recall: 311 / 500,
    f1: 622 / 970,
  });
});
