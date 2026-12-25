import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "playwright-core";
import { pool, hash } from "../../backend/src/config/db.js";
import { args, base, tls } from "../e2e/browser-origin.js";
assert.ok(tls && /^rg_https_[a-f0-9]{32}$/.test(process.env.POSTGRES_DB));
const rounds = process.env.RG_SMOKE === "1" ? 3 : 180;
async function post(path, body, token) {
  const response = await fetch(base + "/api/" + path, {
    method: "POST",
    body: JSON.stringify(body),
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    signal: AbortSignal.timeout(8000),
  });
  assert.equal(response.status, 200, path);
  return response.json();
}
const login = async (email) =>
  (await post("login", { email, password: process.env.DEMO_PASSWORD })).token;
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args,
});
try {
  const password = await hash(process.env.DEMO_PASSWORD),
    units = [];
  for (let i = 0; i < 50; i++) {
    const email = "render" + i + "@rescuegrid.test",
      code = "RG-" + (100 + i);
    await pool.query(
      "WITH d AS (INSERT INTO users(email,role,password_hash) VALUES($1,'driver',$2) RETURNING id) INSERT INTO vehicles(code,driver,on_duty) SELECT $3,id,false FROM d",
      [email, password, code],
    );
    const token = await login(email);
    const { fleet } = await post(
      "shift/start",
      { point: [73.08, 31.42] },
      token,
    );
    units.push({ code, token, shift: fleet[0].shift });
  }
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  await page.addInitScript(
    (token) => {
      sessionStorage.token = token;
    },
    await login("dispatcher@rescuegrid.test"),
  );
  await page.goto(base + "/dispatcher");
  await page.getByText("Live updates", { exact: false }).first().waitFor();
  await page.locator(".geoMark[data-vehicle]").nth(49).waitFor();
  await page
    .locator(".geoMark[data-vehicle]")
    .first()
    .evaluate((el) => el.closest(".atlas").scrollIntoView({ block: "center" }));
  await page.evaluate(() => {
    const seen = new Map();
    window.measurements = seen;
    function sample() {
      const now = Date.now();
      for (const el of document.querySelectorAll(".geoMark[data-vehicle]")) {
        const key = el.dataset.vehicle + "/" + Date.parse(el.dataset.sample);
        if (seen.has(key)) continue;
        const r = el.getBoundingClientRect();
        if (
          r.width &&
          r.height &&
          r.bottom > 0 &&
          r.top < window.innerHeight &&
          r.left < window.innerWidth &&
          r.right > 0
        )
          seen.set(key, now);
      }
      window.requestAnimationFrame(sample);
    }
    window.requestAnimationFrame(sample);
  });
  const start = Date.now(),
    receipts = new Map();
  for (let i = 0; i < rounds; i++) {
    await Promise.all(
      units.map(async ({ code, token, shift }, j) => {
        const sampledAt = Date.now();
        const { receivedAt } = await post(
          "shift/move",
          {
            shift,
            sampledAt,
            accuracy: 5,
            point: [
              73.08 + (j % 10) * 0.003,
              31.414 + Math.floor(j / 10) * 0.004 + (i % 2) * 0.001,
            ],
          },
          token,
        );
        receipts.set(code + "/" + sampledAt, receivedAt);
      }),
    );
    await wait(Math.max(0, start + (i + 1) * 5000 - Date.now()));
    if (i === 2 || (i + 1) % 12 === 0 || i === rounds - 1) {
      const seen = new Map(
        await page.evaluate(() => Array.from(window.measurements)),
      );
      const delays = Array.from(receipts, ([k, t]) => seen.get(k) - t)
        .filter(Number.isFinite)
        .sort((a, b) => a - b);
      const p95 = delays[Math.ceil(0.95 * delays.length) - 1];
      console.log({
        rounds: i + 1,
        delivered: delays.length,
        expected: receipts.size,
        p95,
        max: delays.at(-1),
      });
      assert.ok(delays.length > 0 && delays[0] >= 0);
      if (i === rounds - 1) {
        assert.equal(delays.length, 50 * rounds);
        assert.ok(p95 <= 2000, "Rendered marker P95 exceeds 2 seconds");
      }
    }
  }
} finally {
  await browser.close();
  await pool.end();
}
