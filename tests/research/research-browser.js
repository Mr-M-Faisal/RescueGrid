import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
const artifacts = [
  "evidence.json",
  "intervals.csv",
  "labels.csv",
  "runs.csv",
  "traces.csv",
  "zones.csv",
];
const read = (file) => readFileSync(".local/research/" + file);
const first = artifacts.map(read);
execFileSync(process.execPath, ["simulation/scripts/research.js"]);
artifacts.forEach((file, i) =>
  assert.ok(read(file).equals(first[i]), file + " changed on replay"),
);
console.log("All six deterministic outputs match");
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  for (const width of [1440, 360]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      offline: true,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (!r.url().startsWith("file:")) errors.push("external request");
    });
    await page.goto(
      new URL("../../.local/research/defense.html", import.meta.url).href,
    );
    assert.match(await page.innerText("main"), /29.70/);
    for (const condition of [
      "Baseline",
      "Surge",
      "Closure",
      "Outage",
      "Shift",
    ]) {
      await page.selectOption("select", condition);
      for (let i = 0; i < 9; i++) {
        assert.equal(await page.innerText("#number"), i + 1 + " / 9");
        const body = await page.innerText("main");
        assert.ok(body.toLowerCase().includes(condition.toLowerCase()));
        assert.doesNotMatch(body, /NaN|undefined|Infinity/);
        if (i === 3) assert.equal(await page.locator(".zone").count(), 10);
        if (i === 6) assert.match(body, /332 s/);
        if (i === 7) assert.match(body, /0.8644/);
        if (i === 4) assert.match(body, /66.17%/);
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
          condition + " slide " + i,
        );
        if (i < 8) await page.click("#next");
      }
      for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowLeft");
    }
    await page.evaluate(() =>
      window.dispatchEvent(new window.Event("beforeprint")),
    );
    assert.equal(await page.locator("section").count(), 9);
    await page.evaluate(() =>
      window.dispatchEvent(new window.Event("afterprint")),
    );
    assert.equal(await page.locator("section").count(), 1);
    if (width === 1440) {
      await page.selectOption("select", "Baseline");
      await page.pdf({
        path: ".local/research/briefing.pdf",
        printBackground: true,
        preferCSSPageSize: true,
      });
    }
    assert.deepEqual(errors, []);
    console.log("Offline presentation passed at", width);
    await page.close();
  }
} finally {
  await browser.close();
}
