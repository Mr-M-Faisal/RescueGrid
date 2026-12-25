// Exercise only a fresh, private loopback deployment with synthetic records.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { request, Agent } from "node:https";
import {
  randomBytes,
  randomUUID,
  X509Certificate,
  createHash,
} from "node:crypto";
import { once } from "node:events";
import { execFileSync, spawnSync } from "node:child_process";
import { io } from "socket.io-client";
import { chromium } from "playwright-core";
const rehearsal = process.argv.includes("--ec2-rehearsal");
if(rehearsal && !process.cwd().replaceAll("\\","/").endsWith("/.local/m19-rehearsal")) throw Error("Use the dedicated local rehearsal directory");
const review = process.argv.includes("--aws-loopback");
const project = rehearsal ? "rg-m19-rehearsal" : review ? "rg-aws-review" : "rescuegrid-production";
const base = review ? ".local/aws-review/.local/" : ".local/";
const origin = rehearsal ? "https://127.0.0.1:9419" : review
  ? "https://demo.localhost:9443"
  : "https://127.0.0.1:8443";
const ca = readFileSync(base + "tls/server.crt");
const password = readFileSync(base + "production/bootstrap", "utf8").trim();
const agent = new Agent({
  ca,
  family: 4,
  lookup(_host, _options, callback) {
    callback(null, "127.0.0.1", 4);
  },
});
const random = () => randomBytes(32).toString("hex");
function api(path, body, token, status = 200, from = origin) {
  return new Promise((resolve, reject) => {
    const req = request(
      origin + "/api" + path,
      {
        agent,
        ca,
        method: body ? "POST" : "GET",
        timeout: 80000,
        headers: {
          Origin: from,
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
      },
      (res) => {
        let data = "";
        res.on("data", (v) => (data += v));
        res.on("end", () => {
          try {
            assert.equal(
              res.statusCode,
              status,
              path + " returned " + res.statusCode,
            );
            assert.equal(res.headers["cache-control"], "no-store");
            resolve(status === 204 ? null : JSON.parse(data));
          } catch (err) {
            reject(err);
          }
        });
      },
    );
    req.on("timeout", () => req.destroy(Error("Timeout"))).on("error", reject);
    req.end(JSON.stringify(body));
  });
}
const db = execFileSync("docker", [
  "exec",
  project + "-db-1",
  "psql",
  "-XAt",
  "-U",
  "rg_owner",
  "-d",
  "rescuegrid",
  "-c",
  `SELECT rolsuper,rolcreatedb,rolcreaterole,has_schema_privilege('rg_api','public','CREATE'),has_table_privilege('rg_api','audit_log','UPDATE'),has_table_privilege('rg_api','migrations','INSERT'),has_table_privilege('rg_api','users','DELETE') FROM pg_roles WHERE rolname='rg_api'`,
]);
assert.equal(db.toString().trim(), "f|f|f|f|f|f|f");
assert.deepEqual(await api("/health/ready"), { ready: true });
await api("/health", undefined, null, 403, "https://example.invalid");
const email = "admin@rescuegrid.test";
await api("/login", { email, password: random() }, null, 401);
const { token } = await api("/login", { email, password });
await api("/dashboard/admin", undefined, token);
await api("/dashboard/driver", undefined, token, 403);
await api("/register", { alias: "fictional", password: random() }, null, 403);
const socket = io(origin, {
  agent,
  ca,
  extraHeaders: { Origin: origin },
  auth: { token },
  transports: ["websocket"],
  reconnection: false,
});
try {
  await once(socket, "connect", { signal: AbortSignal.timeout(10000) });
  const event = once(socket, "forecast", {
    signal: AbortSignal.timeout(85000),
  });
  const run = await api(
    "/demand",
    { seed: 42, requestId: randomUUID() },
    token,
  );
  assert.equal((await event)[0], run.id);
  console.log(
    "Restricted grants, origin, auth, signup, dashboard, forecast and WSS passed",
  );
  const code = "RG-" + (10000 + Math.floor(Math.random() * 90000));
  const unit = { kind: "unit", code, skills: ["basic"], equipment: [] };
  await api("/registry", unit, token, 400);
  const passwords = { driver: random(), paramedic: random() };
  const { accounts } = await api("/registry", { ...unit, passwords }, token);
  const sessions = {};
  async function sign(role, email, password) {
    const session = await api("/login", { email, password });
    assert.equal(session.role, role);
    sessions[role] = session.token;
  }
  const call = (role, path, data) => api(path, data, sessions[role]);
  const dash = (role) => call(role, "/dashboard/" + role);
  for (const role of ["driver", "paramedic"]) {
    const address = accounts.find((a) => a.startsWith(role + "-"));
    await sign(role, address, passwords[role]);
    await dash(role);
  }
  const alias = "lab" + random().slice(0, 12);
  const staff = random(),
    hospital = random(),
    citizen = random();
  const dispatcher = await api(
    "/management/staff",
    { alias, role: "dispatcher", organization: 1, password: staff },
    token,
  );
  await sign("dispatcher", dispatcher.email, staff);
  const facility = await api(
    "/registry",
    {
      kind: "hospital",
      name: "Simulation " + alias,
      base: "University Road",
      passwords: { hospital },
    },
    token,
  );
  await sign("hospital", facility.accounts[0], hospital);
  const { settings } = await api("/dashboard/admin", undefined, token);
  const updated = await api(
    "/management/settings",
    { ...settings, signup: true },
    token,
  );
  try {
    const reporter = await api("/register", { alias, password: citizen });
    await sign("citizen", reporter.email, citizen);
  } finally {
    await api(
      "/management/settings",
      { ...settings, revision: updated.revision },
      token,
    );
  }
  const site = (await dash("hospital")).hospitals[0];
  await call("hospital", "/capacity", {
    beds: 2,
    icu: 1,
    ventilators: 1,
    revision: site.revision,
  });
  const { id } = await call("citizen", "/reports", {
    requestId: randomUUID(),
    category: "Injury",
    casualties: 1,
    landmark: "Simulation road",
    point: [73.1, 31.41],
  });
  assert((await dash("dispatcher")).incidents.some((i) => i.id === id));
  const incident = "/incidents/" + id + "/";
  await call("dispatcher", incident + "verify", {});
  await call("driver", "/shift/start", { point: [73.079, 31.418] });
  await call("dispatcher", incident + "assign", {
    vehicle: code,
    reason: "Simulation rehearsal",
  });
  const { assignment } = (await dash("driver")).incidents[0];
  await call("driver", incident + "acknowledge", { assignment });
  const move = (role, action, body = {}) =>
    call(
      role,
      "/missions/" + id + "/" + action,
      role === "driver" ? { assignment, ...body } : body,
    );
  await move("driver", "depart");
  await move("driver", "scene");
  await move("paramedic", "refer", { hospital: site.id, resource: "icu" });
  const { referral } = (await dash("hospital")).incidents[0];
  await move("hospital", "accept", { referral });
  await move("driver", "transport", { referral });
  await move("driver", "arrive");
  await move("paramedic", "handover", {
    referral,
    reference: "SIM-DEPLOY-" + id,
  });
  await move("hospital", "receive", { referral });
  await move("driver", "ready");
  await call("driver", "/shift/end", {});
  assert.equal(
    (await dash("citizen")).incidents[0].timeline.at(-1).status,
    "Closed",
  );
  for (const auth of Object.values(sessions))
    await api("/logout", {}, auth, 204);
  console.log(
    "Six roles passed through dispatch, referral, handover and closure",
  );
  const guest = {
    requestId: randomUUID(),
    key: random(),
    category: "Injury",
    casualties: 1,
    landmark: "Simulation depot",
    point: [73.08, 31.42],
  };
  const receipt = await api("/guest/reports", guest);
  assert.deepEqual(await api("/guest/reports", guest), receipt);
  assert.deepEqual(await api("/guest/track", { key: guest.key }), receipt);
  await api("/logout", {}, token, 204);
  await api("/dashboard/admin", undefined, token, 401);
  console.log("Separate crew logins, guest retry, tracking and logout passed");
  for (const service of ["proxy", "api", "db"]) {
    const output = spawnSync(
      "docker",
      ["logs", project + "-" + service + "-1"],
      { encoding: "utf8" },
    );
    assert.equal(output.status, 0);
    const logs = output.stdout + output.stderr;
    for (const value of [
      email,
      password,
      token,
      guest.key,
      guest.landmark,
      ...Object.values(passwords),
    ])
      assert(!logs.includes(value), "Sensitive log output");
  }
} finally {
  socket.disconnect();
}
const cert = new X509Certificate(ca);
assert(review ? cert.checkHost("demo.localhost") : cert.checkIP("127.0.0.1"));
const pin = createHash("sha256")
  .update(cert.publicKey.export({ type: "spki", format: "der" }))
  .digest("base64");
const args = [
  "--enable-unsafe-swiftshader",
  "--ignore-certificate-errors-spki-list=" + pin,
];
if (review) args.push("--host-resolver-rules=MAP demo.localhost 127.0.0.1");
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args,
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(origin + "/login");
  await page.locator("input[name=account]").fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Open dashboard" }).click();
  await page.waitForURL(origin + "/admin");
  await page.getByRole("heading", { name: "Resource registry" }).waitFor();
  assert.equal(await page.locator("input[name=driver]").count(), 1);
  console.log("Pinned HTTPS mobile admin sign-in and resource registry passed");
} finally {
  await browser.close();
}
