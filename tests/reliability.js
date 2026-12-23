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
  await tab.getByLabel("Nearby landmark").fill("Fictional beacon");
  await tab.getByText("Submit test report").click();
  await tab.getByText("Retry report").click();
  await tab.getByText(/Try again in a minute/).waitFor();
  await tab.getByText("Retry report").click();
  await tab.getByText(/Test report #701/).waitFor();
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
  console.log(
    "Touch viewport, ambiguous submission, throttled retry, slow tracking and key change passed",
  );
} finally {
  await browser.close();
}
