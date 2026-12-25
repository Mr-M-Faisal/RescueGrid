import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const dir = path.resolve(".local/routing");
fs.mkdirSync(dir, { recursive: true });
const source = path.join(dir, "city.osm");
const run = (command, ...args) =>
  execFileSync(command, args, { stdio: "inherit" });
if (!fs.existsSync(source)) {
  run(
    "curl.exe",
    "-fsSL",
    "--compressed",
    "--max-time",
    "180",
    "-A",
    "RescueGridAcademic/1.0 (github.com/Mr-M-Faisal/RescueGrid)",
    "https://api.openstreetmap.org/api/0.6/map?bbox=73.064,31.401,73.137,31.446",
    "-o",
    source + ".part",
  );
  if (
    !fs
      .readFileSync(source + ".part", "utf8")
      .trimEnd()
      .endsWith("</osm>")
  )
    throw Error("Incomplete OSM response");
  fs.renameSync(source + ".part", source);
}
const image = "osrm/osrm-backend:v5.25.0";
if (!fs.existsSync(path.join(dir, "ready"))) {
  for (const args of [
    ["osrm-extract", "-p", "/opt/car.lua", "/data/city.osm"],
    ["osrm-contract", "/data/city.osrm"],
  ])
    run(
      "docker",
      "run",
      "--rm",
      "-v",
      dir + ":/data",
      image,
      ...args,
      "-t",
      "2",
    );
  fs.writeFileSync(path.join(dir, "ready"), image);
}
run("docker", "compose", "--env-file", ".env", "-f", "deployment/docker/docker-compose.yml", "up", "-d", "routing");
for (let i = 0; i < 30; i++) {
  try {
    const data = await (
      await fetch(
        "http://127.0.0.1:5050/route/v1/driving/73.079,31.418;73.11,31.407?overview=false",
      )
    ).json();
    if (data.routes?.[0]?.duration > 0) {
      console.log("Local OSRM ready", data.routes[0].duration, "seconds");
      process.exit(0);
    }
  } catch {}
  await new Promise((resolve) => globalThis.setTimeout(resolve, 1000));
}
throw Error("Local routing probe failed");
