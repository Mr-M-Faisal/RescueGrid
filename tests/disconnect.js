import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { args, base, tls } from "./browser-origin.js";

assert.ok(
  tls && /^rg_https_[a-f0-9]{32}$/.test(process.env.POSTGRES_DB),
  "Use npm run test:https",
);
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args,
});
try {
  async function login(role) {
    const tab = await browser.newPage(
      role === "driver"
        ? {
            isMobile: true,
            hasTouch: true,
            viewport: { width: 390, height: 844 },
          }
        : {},
    );
    await tab.goto(base + "/login?role=" + role);
    await tab.locator("select").selectOption(role);
    await tab.locator("input[type=password]").fill(process.env.DEMO_PASSWORD);
    await tab.getByText("Open dashboard").click();
    await tab.getByText(/Live updates/).waitFor();
    assert.ok(await tab.evaluate(() => window.isSecureContext));
    return tab;
  }
  const driver = await login("driver");
  const desk = await login("dispatcher");
  const fleet = desk.locator(".control p").filter({ hasText: "RG-01" });
  await driver.getByText("Start shift", { exact: true }).click();
  // A geolocation override is timestamped when installed. Wait until the new
  // shift has committed so the simulator never replays a pre-shift position.
  await driver.getByText("Share live GPS", { exact: true }).waitFor();
  await driver.context().grantPermissions(["geolocation"], { origin: base });
  const update = driver.waitForResponse(
    (r) => r.url().endsWith("/shift/move") && r.request().method() === "POST",
  );
  await driver
    .context()
    .setGeolocation({ latitude: 31.42, longitude: 73.08, accuracy: 7 });
  await driver.getByText("Share live GPS").click();
  assert.equal((await update).status(), 200, "First on-shift GPS sample");
  await fleet.filter({ hasText: /GPS .*7 m/ }).waitFor();
  await driver.context().setOffline(true);
  await driver.locator("[inert]").first().waitFor();
  const lostAt = Date.now();
  await fleet.filter({ hasText: /Stale/ }).waitFor({ timeout: 39000 });
  console.log(
    "Stale indicator observed after",
    Date.now() - lostAt,
    "ms of disconnection",
  );
  await driver.waitForTimeout(Math.max(0, 60000 - (Date.now() - lostAt)));
  const inbox = desk.locator(".dispatchInbox");
  await inbox.locator("summary").click();
  await inbox
    .getByText("Stale vehicle position", { exact: true })
    .first()
    .waitFor();
  const recovery = driver.waitForResponse((r) =>
    r.url().includes("/dashboard/driver?after="),
  );
  await driver.context().setOffline(false);
  assert.equal((await recovery).status(), 200);
  await driver.getByText(/Live updates/).waitFor();
  await driver.getByText("Update position").click();
  await fleet.filter({ hasText: /Available/ }).waitFor();
  await driver.getByText("End shift").click();
  await fleet.filter({ hasText: /Off duty/ }).waitFor();
  for (const page of [driver, desk]) {
    await page.getByText("Sign out").click();
    await page.waitForURL(base + "/");
    assert.ok(await page.evaluate(() => !sessionStorage.token));
  }
  console.log(
    "One-minute phone disconnect, stale alert, fresh recovery, end of duty and local sign-out passed",
  );
} finally {
  await browser.close();
}
