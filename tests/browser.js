import "dotenv/config";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const base = "http://127.0.0.1:3000";
const dir = ".local/previews/";
fs.mkdirSync(dir, { recursive: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base, { timeout: 120000 });
  await page.waitForSelector(".city");
  await page.waitForTimeout(2000);
  const capture = async (name) => {
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
    await page.screenshot({ path: dir + name + ".png" });
  };
  await capture("home");
  await page.getByTitle("Switch theme").click();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  await capture("dark");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTitle("Switch theme").click();
  await capture("mobile");
  const manifest = await page.evaluate(async () =>
    (await fetch(document.querySelector("link[rel=manifest]").href)).json(),
  );
  assert.equal(manifest.display, "standalone");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true);
  await page.goto(base + "/citizen");
  await page.getByText("RescueGrid is offline").waitFor();
  await page.context().setOffline(false);
  console.log("Desktop, dark, mobile, offline and manifest passed");
  async function login(role) {
    const tab = await browser.newPage({
      viewport:
        role === "dispatcher"
          ? { width: 1150, height: 800 }
          : { width: 390, height: 844 },
    });
    tab.on("pageerror", (e) => errors.push(e.message));
    await tab.goto(base + "/login?role=" + role, { timeout: 90000 });
    await tab.locator("select").selectOption(role);
    await tab.locator("input").fill(process.env.DEMO_PASSWORD);
    await tab.getByText("Open dashboard").click();
    await tab.waitForURL(base + "/" + role);
    await tab.getByText(/Live updates/).waitFor();
    return tab;
  }
  if (!process.argv.includes("--public")) {
    const citizen = await login("citizen"),
      dispatcher = await login("dispatcher"),
      driver = await login("driver");
    await citizen.getByText("Submit test report").click();
    const receipt = citizen.getByText(/Test report #/);
    await receipt.waitFor();
    const ref = (await receipt.textContent()).match(/#\d+/)[0] + " ";
    const row = (tab) => tab.locator("article").filter({ hasText: ref });
    await row(dispatcher).getByText("Assign RG-01").click();
    await row(driver).getByText("Acknowledge mission").click();
    await row(citizen)
      .getByText(/Acknowledged/)
      .waitFor();
    await citizen.screenshot({ path: dir + "citizen.png", fullPage: true });
    await row(dispatcher)
      .getByText(/End simulation/)
      .click();
    await row(citizen)
      .getByText(/Closed/)
      .waitFor();
    await driver.goto(base + "/admin");
    await driver.getByText(/belongs to another role/).waitFor();
    assert.deepEqual(errors, []);
    console.log("Three-role live browser workflow and route denial passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
