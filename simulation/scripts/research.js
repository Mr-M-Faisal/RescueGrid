import { mkdir, readFile, writeFile } from "node:fs/promises";
import { standbyExample } from "../../simulation/experiments/rehearsal.js";
import { dispatchPolicy } from "../../shared/contracts/index.js";
import {
  digest,
  experiment,
  pairsFor,
} from "../../simulation/experiments/experiments.js";
const read = (path) =>
  readFile(new URL("../../simulation/" + path, import.meta.url), "utf8");
const inputs = JSON.parse(await read("fixtures/faisalabad.json"));
if (
  digest(inputs) !==
  "d0337af22fee28df380e6c9d85194156e247ecc2584e999c92ba13af2ba0f573"
)
  throw Error(
    "Study input changed. Review the protocol before updating the pin.",
  );
const { evidence, runs, traces, timings } = experiment(inputs);
const output = new URL("../../.local/research/", import.meta.url);
await mkdir(output, { recursive: true });
const save = (name, data) => writeFile(new URL(name, output), data);
async function csv(name, rows) {
  const keys = Object.keys(rows[0]);
  const field = (v) =>
    typeof v === "string" ? '"' + v.replaceAll('"', '""') + '"' : String(v);
  await save(
    name + ".csv",
    [
      keys.join(","),
      ...rows.map((row) => keys.map((k) => field(row[k])).join(",")),
    ].join("\n") + "\n",
  );
}
const intervals = [],
  zones = [];
for (const { condition, effects, geography } of evidence.results) {
  for (const [contrast, metrics] of Object.entries(effects))
    for (const [metric, result] of Object.entries(metrics))
      intervals.push({ condition, contrast, metric, ...result });
  for (const row of geography) zones.push({ condition, ...row });
}
const model = JSON.parse(await read("fixtures/model-manifest.json"));
if (model.forecast !== evidence.forecast)
  throw Error("Forecast provenance does not match");
const manifest = {
  model,
  standby: standbyExample(),
  ...evidence,
  dispatchPolicy,
  rules: inputs.rules,
  seeds: inputs.seeds,
};
await save("evidence.json", JSON.stringify(manifest, null, 2) + "\n");
for (const [name, rows] of Object.entries({
  runs,
  traces,
  intervals,
  zones,
  labels: inputs.seeds.flatMap(pairsFor),
  timing: timings,
}))
  await csv(name, rows);
await save(
  "defense.html",
  (await read("reports/defense.html")).replace("/*DATA*/", () =>
    JSON.stringify({ ...manifest, timings }).replaceAll("<", "\\u003c"),
  ),
);
console.log(
  "Synthetic study saved in .local/research/defense.html",
  runs.length,
  "runs. Trace",
  evidence.trace,
);
