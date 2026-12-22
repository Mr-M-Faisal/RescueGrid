import "dotenv/config";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { roles } from "../packages/contracts/index.js";
import { ur } from "../apps/web/lib/ur.js";
import fs from "node:fs";
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const base = "http://127.0.0.1:3000";
const dir = ".local/previews/";
fs.mkdirSync(dir, { recursive: true });
try {
  const tab = await browser.newPage({
    viewport: { width: 360, height: 800 },
    reducedMotion: "reduce",
  });
  const errors = [];
  tab.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => tab.getByRole("button", { name, exact: true });
  const fits = async (route) => {
    await tab.waitForSelector('html[lang="ur"][dir="rtl"]', {
      state: "attached",
    });
    const overflow = await tab.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert.equal(overflow, 0, route + " overflow " + overflow);
    await tab.screenshot({ path: dir + "ur-" + route + ".png" });
    console.log("RTL", route);
  };
  const response = await tab.goto(base, { timeout: 120000 });
  assert.match(
    response.headers()["content-security-policy"],
    /frame-ancestors 'none'/,
  );
  await tab.waitForSelector(".language");
  await tab.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await button("اردو").click();
  await fits("home");
  await tab.getByTitle(ur["Install app"]).click();
  await tab.getByRole("dialog").waitFor();
  await tab.keyboard.press("Escape");
  await tab.goto(base + "/report");
  await tab.getByText(ur["Submit test report"]).waitFor();
  await fits("report");
  await tab.context().setOffline(true);
  await tab.goto(base + "/login?role=driver");
  await tab.getByText("ریسکیو گرڈ آف لائن ہے").waitFor();
  await tab.context().setOffline(false);
  await tab.locator("select").waitFor();
  await tab.waitForFunction(
    () => document.querySelector("select")?.value === "driver",
  );
  await fits("login");
  for (const role of Object.keys(roles)) {
    await tab.goto(base + "/login?role=" + role);
    await tab.getByText(ur["Open dashboard"]).waitFor();
    await tab.locator("select").selectOption(role);
    await tab.locator("[name=password]").fill(process.env.DEMO_PASSWORD);
    await tab.getByText(ur["Open dashboard"]).click();
    await tab.waitForURL(base + "/" + role);
    await tab.getByText(ur["Live updates"], { exact: false }).first().waitFor();
    await tab.locator("main h2").first().waitFor();
    assert.ok(
      (await tab.locator("main h2").first().innerText()).includes(
        ur[roles[role]],
      ),
    );
    await fits(role);
    if (role === "citizen") {
      const field = tab.getByLabel(ur["Nearby landmark"]);
      await field.fill("آزمائشی مقام");
      await tab.locator("[name=category]").selectOption("Injury");
      await button("English").click();
      assert.equal(
        await tab.getByLabel("Nearby landmark").inputValue(),
        "آزمائشی مقام",
      );
      await button("اردو").click();
      await tab.context().setOffline(true);
      await tab.locator("[inert]").first().waitFor();
      await tab.context().setOffline(false);
      await tab.locator("[inert]").first().waitFor({ state: "detached" });
      await tab
        .getByText(ur["Live updates"], { exact: false })
        .first()
        .waitFor();
      assert.equal(await field.inputValue(), "آزمائشی مقام");
      assert.equal(await tab.locator("[name=category]").inputValue(), "Injury");
    }
    if (role === "admin" || role === "dispatcher") {
      await tab.locator(".reports summary").first().click();
      await fits(role + "-reports");
    }
    await tab.getByText(ur["Sign out"], { exact: true }).click();
    await tab.waitForURL(base + "/");
  }
  const paths = await tab.evaluate(async () =>
    (
      await Promise.all(
        (await caches.keys()).map(async (k) =>
          (await (await caches.open(k)).keys()).map(
            (r) => new URL(r.url).pathname,
          ),
        ),
      )
    )
      .flat()
      .sort(),
  );
  assert.deepEqual(paths, ["/icon-192.png", "/icon-512.png", "/offline.html"]);
  assert.deepEqual(errors, []);
  console.log(
    "Urdu navigation, offline recovery, drafts, six roles and public cache passed",
  );
} finally {
  await browser.close();
}
