import {graphNames,fingerprint} from "./graph.js";
import {contract} from "./contract.js";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

const tracked = execFileSync("git", ["ls-files", "-z"], {
  encoding: "utf8",
}).split("\0");
const files = tracked.filter((f) =>
  /^(?:backend\/src\/(?:[a-z-]+\/)?[\w-]+\.js|frontend\/(?:app|components|lib|context|services|locales|public)\/.+\.(?:js|jsx|css|png|html)|frontend\/(?:next\.config\.mjs|postcss\.config\.mjs|jsconfig\.json)|database\/migrations\/\d+\.sql|shared\/contracts\/index\.js|simulation\/(?:(?:algorithms|reports|experiments)\/[\w-]+\.js|scenarios\/scenario\.py|fixtures\/[\w-]+\.json)|ai-engine\/(?:demand\.py|forecast\.txt))$/.test(
    f,
  ),
);
files.push(
  "deployment/docker/Dockerfile",
  ".dockerignore",
  "package.json",
  "package-lock.json",
  "deployment/docker/docker-compose.prod.yml",
  "deployment/nginx/default.conf.template",
  "deployment/aws/setup.sh",
  "deployment/aws/renew.sh",
  "deployment/scripts/deploy.js",
  "deployment/scripts/backup.js",
  "deployment/scripts/migrations.js",
  "deployment/scripts/provision.js",
);
files.push("deployment/docker/docker-compose.ec2.yml", "deployment/aws/ec2-setup.sh","deployment/aws/ec2-preflight.mjs",...["monitor","backup"].flatMap(k=>["timer","service"].map(ext=>"deployment/aws/rescuegrid-"+k+"."+ext)),...["cloudpulse","contract","graph","monitor","release-ec2","presentation","backup-offsite"].map(k=>"deployment/scripts/"+k+".js"),...graphNames.map(n=>".local/routing/"+n));
const graphHash=fingerprint();
// Check the bytes being transferred, including local uncommitted edits.
const sensitive = [];
if (fs.existsSync(".env")) {
  for (const [key, value] of Object.entries(
    parseEnv(fs.readFileSync(".env", "utf8")),
  ))
    if (/password|secret|token|private_key/i.test(key) && value.length >= 8)
      sensitive.push(value);
}
for (const key of ["bootstrap", "runtime", "owner", "cache"]) {
  const file = ".local/production/" + key;
  if (fs.existsSync(file)) sensitive.push(fs.readFileSync(file, "utf8").trim());
}
for (const file of files) {
  if (
    /(?:^|\/)\.env|credential|secret|private|[\r\n\\]/i.test(file) ||
    !fs.lstatSync(file).isFile() ||
    fs.realpathSync(file) !== path.resolve(fs.realpathSync("."), file)
  )
    throw Error("Unexpected package input: " + file);
  const bytes = fs.readFileSync(file);
  if (
    sensitive.some((value) => value && bytes.includes(value)) ||
    /-----BEGIN (?:[A-Z0-9 ]*PRIVATE KEY|CERTIFICATE)-----|AKIA[A-Z0-9]{16}|(?:ghp_|github_pat_)[A-Za-z0-9_]{20,}|(?:postgres(?:ql)?|redis):\/\/[^/\s]+:[^/\s]+@/.test(
      bytes.toString("latin1"),
    )
  )
    throw Error("Potential private material in " + file);
  if (file.endsWith(".sh") && fs.readFileSync(file, "utf8").includes("\r"))
    throw Error("Shell scripts need LF endings");
}
fs.mkdirSync(".local/aws", { recursive: true, mode: 0o700 });
const output = ".local/aws/rescuegrid-" + Date.now() + ".tar.gz";
const tar = (...args) =>
  execFileSync("tar", args, {
    encoding: "utf8",
    input: files.join("\n") + "\n",
  });
tar("-czf", output, "-T", "-");
const entries = tar("-tzf", output).trim().split(/\r?\n/);
if (entries.length !== files.length || entries.some((e, i) => e !== files[i]))
  throw Error("Review archive contents");
const digest = createHash("sha256")
  .update(fs.readFileSync(output))
  .digest("hex");
fs.writeFileSync(
  output + ".sha256",
  digest + "  " + output.split("/").at(-1) + "\n",
  { flag: "wx" },
);
console.log(
  "Private deployment package",
  output,
  files.length,
  "files",
  digest,
);

console.log("Contract",contract(),"Graph",graphHash);
