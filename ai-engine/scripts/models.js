import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { digest } from "../../simulation/experiments/experiments.js";
import { zones } from "../../simulation/algorithms/replay.js";
import inputs from "../../simulation/fixtures/faisalabad.json" with { type: "json" };
const python =
  process.platform === "win32"
    ? ".local/venv/Scripts/python.exe"
    : ".local/venv/bin/python";
const model = JSON.parse(
  execFileSync(python, ["-B", "ai-engine/archive.py"], { encoding: "utf8" }),
);
model.zones = model.zones.map((row, i) => ({ name: zones[i], ...row }));
model.forecast = digest(inputs.forecast);
model.dependencies = readFileSync("ai-engine/forecast.txt", "utf8")
  .trim()
  .split(/\r?\n/);
const data = JSON.stringify(model, null, 2) + "\n";
writeFileSync(".local/models/" + model.version + "/manifest.json", data);
console.log(
  "Verified",
  model.hours * zones.length,
  "frozen hourly values for",
  model.version,
);
if (!process.argv.includes("--generate")) {
  const expected = JSON.parse(
    readFileSync("simulation/fixtures/model-manifest.json", "utf8"),
  );
  if (digest({ ...model, python: expected.python }) !== digest(expected))
    throw Error(
      "Model lineage changed. Compare the local and frozen manifests.",
    );
  console.log("Model manifest matches. Local Python", model.python);
}
