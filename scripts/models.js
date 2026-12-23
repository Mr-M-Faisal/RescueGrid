import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { digest } from "../services/simulation/experiments.js";
import { zones } from "../services/simulation/replay.js";
import inputs from "../services/simulation/fixtures/faisalabad.json" with { type: "json" };
const python =
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python";
const model = JSON.parse(
  execFileSync(python, ["-B", "services/ai/archive.py"], { encoding: "utf8" }),
);
model.zones = model.zones.map((row, i) => ({ name: zones[i], ...row }));
model.forecast = digest(inputs.forecast);
model.dependencies = readFileSync("services/ai/forecast.txt", "utf8")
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
    readFileSync("services/simulation/fixtures/model-manifest.json", "utf8"),
  );
  if (digest({ ...model, python: expected.python }) !== digest(expected))
    throw Error(
      "Model lineage changed. Compare the local and frozen manifests.",
    );
  console.log("Model manifest matches. Local Python", model.python);
}
