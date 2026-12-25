import fs from "node:fs";
import { randomBytes, X509Certificate, createPrivateKey } from "node:crypto";
import { execFileSync } from "node:child_process";
import { get } from "node:https";
import { setTimeout as delay } from "node:timers/promises";
import { parseEnv } from "node:util";
const [action, tag] = process.argv.slice(2);
const base = ".local/production/";
const settings = base + "settings.env";
if (action === "init") {
  if (
    tag &&
    (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(tag) ||
      tag.length > 253)
  )
    throw Error("Expected a lowercase DNS hostname without scheme or port");
  fs.mkdirSync(base, { recursive: true, mode: 0o700 });
  const create = (path, value) =>
    fs.writeFileSync(path, value, { flag: "wx", mode: 0o600 });
  create(
    settings,
    tag
      ? `RG_HOST=${tag}\nRG_PORT=443\nRG_BIND=0.0.0.0\n`
      : "RG_HOST=127.0.0.1\nRG_PORT=8443\nRG_BIND=127.0.0.1\n",
  );
  for (const key of ["owner", "runtime", "cache", "bootstrap"])
    create(base + key, randomBytes(32).toString("hex"));
  console.log(
    "Private settings created. Preserve them and limit access to the deployment account.",
  );
  process.exit(0);
}
const env = parseEnv(fs.readFileSync(settings, "utf8"));
if (
  Object.keys(env).some((k) => !["RG_HOST", "RG_BIND", "RG_PORT"].includes(k))
)
  throw Error("Unexpected deployment setting");
const secrets = ["owner", "runtime", "cache", "bootstrap"].map((name) =>
  fs.readFileSync(base + name, "utf8").trim(),
);
if (
  !secrets.every((v) => /^[0-9a-f]{64}$/.test(v)) ||
  new Set(secrets).size !== 4
)
  throw Error("Invalid or repeated secret");
const { RG_HOST: host, RG_BIND: bind, RG_PORT: port } = env;
if (
  !/^[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?)+$/.test(
    host,
  ) ||
  !["127.0.0.1", "0.0.0.0"].includes(bind) ||
  !(/^[1-9]\d{0,4}$/.test(port) && Number(port) <= 65535) ||
  (bind === "0.0.0.0" && (host === "127.0.0.1" || port !== "443"))
)
  throw Error("Invalid deployment settings");
const suffix = port === "443" ? "" : ":" + port;
const origin = "https://" + host + suffix;
const cert = fs.readFileSync(".local/tls/server.crt");
const leaf = new X509Certificate(cert);
if (
  !leaf.checkPrivateKey(
    createPrivateKey(fs.readFileSync(".local/tls/server.key")),
  ) ||
  !(host === "127.0.0.1" ? leaf.checkIP(host) : leaf.checkHost(host)) ||
  Date.parse(leaf.validTo) < Date.now() + 86400000 ||
  Date.parse(leaf.validFrom) > Date.now()
)
  throw Error("Check TLS key, host and expiry");
const ca = host === "127.0.0.1" ? cert : undefined;
async function health() {
  for (const path of [
    "/api/health/ready",
    "/login",
    "/socket.io/?EIO=4&transport=polling",
  ]) {
    await new Promise((resolve, reject) => {
      // Retain the public Host header, SNI and certificate checks behind a restricted firewall.
      const target =
        host !== "127.0.0.1" && process.argv.includes("--local-probe")
          ? {
              hostname: "127.0.0.1",
              servername: host,
              headers: { Host: host + suffix },
            }
          : {};
      const req = get(
        origin + path,
        { ca, timeout: 6000, ...target },
        (res) => {
          let body = "";
          res.on("data", (chunk) => (body += chunk));
          res.on("end", () =>
            res.statusCode === 200 &&
            res.headers["strict-transport-security"] &&
            (path.startsWith("/api")
              ? body === '{"ready":true}'
              : path.startsWith("/socket")
                ? body.startsWith("0{")
                : body.includes("<html"))
              ? resolve()
              : reject(Error("Unexpected HTTPS response " + res.statusCode)),
          );
        },
      );
      req
        .on("timeout", () => req.destroy(Error("Health timeout")))
        .on("error", reject);
    });
  }
  console.log("HTTPS, app, database, Redis and Socket.IO ready", origin);
}
if (action === "health") await health();
else {
  if (
    !["release", "rollback", "prepare","promote"].includes(action) ||
    !/^[a-z0-9][a-z0-9.-]{0,63}$/.test(tag || "")
  )
    throw Error("Specify a release tag");
  const ec2 = process.argv.includes("--ec2");
  if(action==="promote" && !ec2) throw Error("Promotion requires EC2 settings");
  const overlay=ec2?["-f","deployment/docker/docker-compose.ec2.yml"]:[];
  const options = {
    stdio: "inherit",
    env: { ...process.env, ...env, RG_SUFFIX: suffix, RG_TAG: tag },
  };
  const compose = (...args) =>
    execFileSync(
      "docker",
      [
        "compose",
        "--env-file",
        settings,
        "-f",
        "deployment/docker/docker-compose.prod.yml",
        ...overlay,
        ...args,
      ],
      options,
    );
  compose("config", "--quiet");
  const history = base + "history.log";
  const released =
    fs.existsSync(history) &&
    fs
      .readFileSync(history, "utf8")
      .split("\n")
      .some((row) => row.endsWith(" release " + tag));
  if (action === "rollback" && !released)
    throw Error("Rollback requires a previously verified release");
  if ((action==="release" || action==="promote") && released) throw Error("Choose a new release tag");
  if (action === "release") {
    // Keep the Next.js compiler and Python dependency installation apart on small hosts.
    compose("build", "api");
    compose("build", "web");
  }
  if (action === "rollback")
    for (const service of ["api", "web"])
      execFileSync(
        "docker",
        ["image", "inspect", "rescuegrid-" + service + ":" + tag],
        { stdio: "ignore" },
      );
  compose("up", "-d", "--wait", "db", "redis", "routing");
  if (action !== "prepare") {
    if (action === "release" || action==="promote") {
      const existing = execFileSync(
        "docker",
        [
          "compose",
          "--env-file",
          settings,
          "-f",
          "deployment/docker/docker-compose.prod.yml",
          "exec",
          "-T",
          "db",
          "psql",
          "-U",
          "rg_owner",
          "-d",
          "rescuegrid",
          "-XAtc",
          "select to_regclass('public.migrations')",
        ],
        { ...options, stdio: "pipe" },
      )
        .toString()
        .trim();
      if (existing)
        execFileSync(
          process.execPath,
          ec2 && host!=="127.0.0.1" ? ["deployment/scripts/backup-offsite.js","upload"] : ["deployment/scripts/backup.js", "--production"],
          options,
        );
      compose("run", "--rm", "--no-deps", "migrate");
    }
    compose("up", "-d", "--no-build", "--wait", "api", "web");
    compose("up", "-d", "--no-deps", "--force-recreate", "--wait", "proxy");
    for (let i = 0; ; i++)
      try {
        await health();
        break;
      } catch (err) {
        if (i >= 8) throw err;
        await delay(2000);
      }

    fs.appendFileSync(
      base + "history.log",
      new Date().toISOString() + " " + (action==="promote"?"release":action) + " " + tag + "\n",
    );
  }
}
