import { renderReport } from "../../simulation/reports/report.js";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { policies, study, scenario } from "../../simulation/experiments/study.js";
import { reportConditions } from "../../shared/contracts/index.js";

const file = new URL(
  "../../simulation/fixtures/faisalabad.json",
  import.meta.url,
);
const inputs = JSON.parse(readFileSync(file, "utf8"));
const digest = createHash("sha256")
  .update(JSON.stringify(inputs))
  .digest("hex");
const out = fileURLToPath(new URL("../../.local/evaluation/", import.meta.url));
const rows = [],
  runs = [],
  zoneRows = [];
const format = (x) => x.toFixed(2);
assert.equal(inputs.sites.length, 6);
assert.equal(inputs.rules.target, 360);
assert.equal(inputs.rules.minimum, 720);
assert.equal(inputs.seeds.length, 20);
assert.equal(new Set(inputs.seeds).size, 20);
const callCounts = inputs.seeds.map((seed) => scenario(seed).length);
assert.ok(callCounts.every((n) => n === 500));
const comparisons = [];
for (const condition of reportConditions) {
  const result = study(inputs, condition);
  assert.deepEqual(
    result.runs.map((r) => r.seed),
    inputs.seeds,
  );
  for (const run of result.runs) {
    for (const policy of policies) {
      const {
        p90,
        median,
        reached,
        unserved,
        missing,
        byZone,
        empty,
        relocation,
        utilization,
        moves,
      } = run[policy];
      assert.equal(
        byZone.reduce((sum, z) => sum + z.total, 0),
        500,
      );
      assert.ok(
        [
          median,
          p90,
          reached,
          unserved,
          missing,
          empty,
          relocation,
          utilization,
        ].every(Number.isFinite),
      );
      assert.ok(
        p90 >= median &&
          median > 0 &&
          reached >= 0 &&
          unserved >= 0 &&
          reached + unserved <= 100.000001,
      );
      assert.ok(policy === "D" || moves.length === 0);
      runs.push([
        condition,
        run.seed,
        policy,
        median,
        p90,
        reached,
        unserved,
        missing,
        empty,
        relocation,
        utilization,
        moves.length,
      ]);
    }
  }
  for (const z of result.byZone)
    zoneRows.push([condition, z.name, ...z.values]);
  for (const m of result.metrics.filter((m) => m.key !== "ms")) {
    rows.push([condition, m.key, ...m.values, m.difference, m.low, m.high]);
    if (["p90", "reached", "unserved"].includes(m.key))
      comparisons.push(
        "| " +
          [
            condition,
            m.key,
            ...m.values.map(format),
            format(m.difference),
            format(m.low) + " to " + format(m.high),
          ].join(" | ") +
          " |",
      );
  }
}
const report = [
  "# Faisalabad policy replay",
  "",
  "Academic simulation using frozen research inputs. Four units, six sites, ten zones and 20 matched seeds. Each condition reuses the same 10,000 calls. Each policy sees the same demand within a condition.",
  "",
  "Input SHA-256 `" + digest + "`",
  "",
  "A uses straight-line distance. B uses road time. C jointly matches simultaneous requests. D adds standby reviews to C.",
  "",
  "| Condition | Measure | A | B | C | D | D minus C | Paired 95% interval |",
  "|---|---|---:|---:|---:|---:|---:|---:|",
  ...comparisons,
  "",
  "Each p90 is the mean of per-run 90th percentiles in seconds among served calls. Reached and unserved use all calls. Reached means arrival within six minutes. Differences in rates are percentage points. Intervals resample the 20 paired differences 2,000 times and are exploratory. Timing measurements are excluded to keep the output deterministic.",
  "",
  "Inspect missed calls alongside coverage. One demand profile and a fixed synthetic fleet cannot establish performance in a real emergency system.",
  "",
].join("\n");
if (process.argv.includes("--verify")) {
  console.log(JSON.stringify({ digest, rows, runs, zoneRows }));
} else {
  mkdirSync(out, { recursive: true });
  function csv(name, header, data) {
    const lines = data.map((row) =>
      row
        .map((value) =>
          typeof value === "string"
            ? '"' + value.replaceAll('"', '""') + '"'
            : value,
        )
        .join(","),
    );
    writeFileSync(join(out, name), [header, ...lines, ""].join("\n"));
  }
  csv("metrics.csv", "condition,measure,A,B,C,D,D_minus_C,low,high", rows);
  csv(
    "runs.csv",
    "condition,seed,policy,median_s,p90_s,reached_pct,unserved_pct,missing,empty_km,relocation_km,utilization_pct,moves",
    runs,
  );
  csv("zones.csv", "condition,zone,A_pct,B_pct,C_pct,D_pct", zoneRows);
  writeFileSync(join(out, "report.md"), report);
  writeFileSync(
    join(out, "comparison.html"),
    renderReport(rows, zoneRows, digest),
  );
  console.log("Evaluated", runs.length, "policy runs in .local/evaluation");
  console.log(report);
}
