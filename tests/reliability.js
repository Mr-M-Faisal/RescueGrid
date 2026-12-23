import { setTimeout } from "node:timers";
import { chromium } from "playwright-core";
import { args, base } from "./browser-origin.js";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args,
});
try {
  const tab = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  await tab.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (callback) => {
      window.pendingGPS = () =>
        callback({ coords: { longitude: 73.079, latitude: 31.418 } });
    };
  });
  const writes = [];
  await tab.route("**/guest/reports", async (r) => {
    const body = r.request().postDataJSON();
    writes.push(body);
    if (writes.length === 1) return r.abort();
    if (writes.length === 2)
      return r.fulfill({
        status: 429,
        json: { error: "Try again in a minute" },
      });
    return r.fulfill({ json: { id: 701, status: "Reported" } });
  });
  await tab.goto(base + "/report");
  const landmark = tab.getByLabel("Nearby landmark"),
    preset = tab.getByLabel("Test location");
  await landmark.fill("Clock Tower");
  assert.equal(await preset.inputValue(), "Canal Road");
  await tab.getByText("Use my GPS").click();
  assert.ok(await tab.getByText("Submit test report").isDisabled());
  await preset.selectOption("D Ground");
  await tab.evaluate(() => window.pendingGPS());
  assert.equal(await landmark.inputValue(), "D Ground");
  assert.equal(await tab.getByText("Confirm GPS pin").count(), 0);
  await tab.getByText("Use my GPS").click();
  await tab.evaluate(() => window.pendingGPS());
  await tab.getByText("Confirm GPS pin").waitFor();
  assert.ok(await tab.getByText("Submit test report").isDisabled());
  await tab.getByText("Keep selected pin").click();
  await landmark.fill("Clock Tower");
  await tab.getByText("Submit test report").click();
  await tab.getByText("Retry report").click();
  await tab.getByText(/Try again in a minute/).waitFor();
  await tab.getByText("Retry report").click();
  await tab.getByText(/Test report #701/).waitFor();
  assert.deepEqual(writes[0].point, [73.11, 31.407]);
  assert.equal(writes[0].landmark, "Clock Tower");
  assert.equal(writes.length, 3);
  assert.deepEqual(writes[0], writes[1]);
  assert.deepEqual(writes[1], writes[2]);
  let inFlight = 0,
    max = 0;
  await tab.route("**/guest/track", async (r) => {
    max = Math.max(max, ++inFlight);
    await new Promise((resolve) => setTimeout(resolve, 3500));
    inFlight--;
    await r.fulfill({
      json: {
        id: r.request().postDataJSON().key === "different" ? 702 : 701,
        status: "Reported",
      },
    });
  });
  await tab.getByText("Track incident").click();
  await tab.getByText(/#701/).waitFor({ timeout: 12000 });
  await tab.evaluate(() => {
    location.hash = "different";
  });
  await tab.getByText(/#701/).waitFor({ state: "detached", timeout: 1500 });
  await tab.getByText(/#702/).waitFor();
  assert.equal(max, 1);
  const desk = await browser.newPage({ serviceWorkers: "block" });
  let snapshots = 0,
    plans = 0,
    failAll = false;
  const incident = {
    id: 701,
    root: 701,
    status: "Verified",
    requested: 1,
    category: "Road collision",
    created_at: new Date(),
    landmark: "Canal Road",
    lat: 31.43,
    lng: 73.13,
    casualties: 1,
  };
  await desk.route("**/dashboard/dispatcher**", (r) => {
    snapshots++;
    return r.fulfill({
      json: {
        account: {},
        stations: [],
        fleet: [],
        notifications: [],
        reviews: [],
        failures: [],
        hospitals: [],
        incidents: [incident],
      },
    });
  });
  const unit = {
    name: "SIM-REVIEW",
    skills: [],
    equipment: [],
    blocked: [],
    trip: {
      seconds: 75,
      meters: 800,
      line: [
        [73.08, 31.42],
        [73.13, 31.43],
      ],
    },
    located_at: new Date(),
  };
  await desk.route("**/plans/701*", async (r) => {
    if (failAll)
      return r.fulfill({ status: 503, json: { error: "Service unavailable" } });
    if (!r.request().url().includes("?")) return r.fulfill({ json: [unit] });
    plans++;
    if (plans === 1) {
      await new Promise((resolve) => setTimeout(resolve, 5900));
      return r.fulfill({
        json: { rows: [unit], unavailable: "No coverage", token: "synthetic" },
      });
    }
    if (plans === 2)
      return r.fulfill({ status: 503, json: { error: "Service unavailable" } });
    return r.fulfill({
      json: { rows: [unit], unavailable: "No coverage", token: "synthetic" },
    });
  });
  await desk.goto(base + "/login?role=dispatcher");
  await desk.locator("select").selectOption("dispatcher");
  await desk.locator("input[type=password]").fill(process.env.DEMO_PASSWORD);
  await desk.getByText("Open dashboard").click();
  await desk.getByText("Assign SIM-REVIEW").waitFor({ timeout: 16000 });
  assert.ok(snapshots >= 2);
  const manual = desk.getByText("Override SIM-REVIEW");
  await manual.waitFor({ timeout: 11000 });
  assert.ok(await manual.isDisabled());
  await desk.getByLabel("Override or manual reason").fill("Exercise fallback");
  assert.ok(await manual.isEnabled());
  failAll = true;
  await desk
    .getByText("Road comparison failed.", { exact: false })
    .waitFor({ timeout: 11000 });
  const retry = desk.getByText("Retry now", { exact: true });
  await retry.waitFor({ timeout: 11000 });
  failAll = false;
  await retry.click();
  await desk.getByText("Assign SIM-REVIEW").waitFor();
  await desk.close();
  console.log(
    "Stable delayed comparison, manual fallback and explicit retry passed",
  );
  console.log(
    "Touch viewport, ambiguous submission, throttled retry, slow tracking and key change passed",
  );
} finally {
  await browser.close();
}
