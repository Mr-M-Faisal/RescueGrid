import { renderReport } from "../../simulation/reports/report.js";
import test from "node:test";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
test("Frozen study replays all paired scenarios and reproduces reported effects", () => {
  const verify = () =>
    execFileSync(process.execPath, ["simulation/scripts/evaluate.js", "--verify"], {
      encoding: "utf8",
    });
  const first = verify();
  assert.equal(verify() === first, true, "Replays differ");
  const { digest, rows, runs, zoneRows } = JSON.parse(first);
  assert.equal(
    digest,
    "d0337af22fee28df380e6c9d85194156e247ecc2584e999c92ba13af2ba0f573",
  );
  assert.equal(runs.length, 320);
  assert.equal(zoneRows.length, 40);
  const html = renderReport(rows, zoneRows, digest);
  assert.equal(html.match(/<section>/g).length, 4);
  assert.equal(html.match(/<li>/g).length, 40);
  assert.ok(html.includes("-18.91 pp"));
  assert.ok(!html.includes("<script"));
  assert.equal(rows.length, 32);
  for (const [condition, ...expected] of [
    ["Baseline", 2.25, 3.58, 0.09],
    ["Surge", -13.8, 3.09, 0.26],
    ["Closure", -22.95, 3.12, 0.47],
    ["Outage", -54.7, 4.83, -0.51],
  ]) {
    const actual = ["p90", "reached", "unserved"].map((key) => {
      const [, , , , c, d, delta, low, high] = rows.find(
        (r) => r[0] === condition && r[1] === key,
      );
      assert.ok(Math.abs(d - c - delta) < 1e-8);
      assert.ok(low <= high);
      return Number(delta.toFixed(2));
    });
    assert.deepEqual(actual, expected);
  }
});
