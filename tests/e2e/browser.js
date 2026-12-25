import "dotenv/config";
import { args, base } from "./browser-origin.js";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args,
});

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
  // ready can resolve during activation, before clients.claim() completes.
  await page.waitForFunction(async () => {
    const controller = navigator.serviceWorker.controller;
    return controller?.state === "activated" && Boolean(await caches.match("/offline.html"));
  });
  await page.context().setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  const offline = await page.goto(base + "/citizen");
  assert(offline?.fromServiceWorker(), "Expected navigation handled by the active worker");
  await page.getByText("RescueGrid is offline").waitFor();
  await page.context().setOffline(false);
  console.log("Desktop, dark, mobile, offline and manifest passed");
  async function login(role, address) {
    const tab = await browser.newPage({
      viewport:
        role === "dispatcher"
          ? { width: 1150, height: 800 }
          : { width: 390, height: 844 },
    });
    tab.on("pageerror", (e) => errors.push(e.message));
    await tab.goto(base + "/login?role=" + role, { timeout: 90000 });
    await tab.locator("select").selectOption(address ? "registered" : role);
    if (address) await tab.locator("[name=account]").fill(address);
    await tab.locator("input[type=password]").fill(process.env.DEMO_PASSWORD);
    await tab.getByText("Open dashboard").click();
    await tab.waitForURL(base + "/" + role);
    await tab.getByText(/Live updates/).waitFor();
    return tab;
  }
  if (!process.argv.includes("--public")) {
    if (process.env.TEST_FORECAST) {
      const viewer = await login("dispatcher");
      const trainer = await login("admin");
      for (const tab of [trainer, viewer])
        await tab.getByText(/Demand forecasts/).click();
      assert.equal(await viewer.getByText("Train and compare").count(), 0);
      await trainer.getByLabel("History seed").fill("42");
      await trainer.getByText("Train and compare").click();
      await trainer.getByText(/Outcome pending/).waitFor({ timeout: 75000 });
      await trainer
        .getByLabel("Saved forecasts")
        .locator("option:checked:not([disabled])")
        .waitFor({ state: "attached" });
      const id = await trainer.getByLabel("Saved forecasts").inputValue();
      await viewer.getByLabel("Saved forecasts").selectOption(id);
      await viewer.getByText(/Outcome pending/).waitFor();
      const areas = await viewer
        .locator(".heat polygon")
        .evaluateAll((polygons) =>
          polygons.map((p) => {
            const points = Array.from(p.points);
            return Math.abs(
              points.reduce((sum, v, i) => {
                const next = points[(i + 1) % points.length];
                return sum + v.x * next.y - next.x * v.y;
              }, 0) / 2,
            );
          }),
        );
      assert.equal(areas.length, 10);
      assert.ok(areas.every((a) => a > 0));
      assert.ok(Math.abs(areas.reduce((a, b) => a + b, 0) - 640 * 460) < 1);

      await viewer.getByLabel("Forecast origin").press("Home");
      await viewer.getByText(/Observed in replay/).waitFor();
      await viewer.getByText("Past calls", { exact: true }).click();
      await viewer.getByText(/Previous hour/).waitFor();
      await viewer.locator(".heat g").first().press("Enter");
      assert.equal(await viewer.getByLabel("Inspect zone").inputValue(), "0");
      await viewer.getByText("Forecast", { exact: true }).click();
      await viewer.getByLabel("Forecast origin").press("ArrowRight");
      await viewer.getByText(/Forecast error report/).click();
      assert.equal(await viewer.locator(".errorsTable tbody tr").count(), 10);
      await viewer
        .locator(".demand:not(.standby)")
        .screenshot({ path: dir + "forecast.png" });
      await trainer.getByText(/Forecast error report/).click();
      await trainer.getByTitle("Switch theme").click();
      assert(
        await trainer.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      );
      await trainer
        .locator(".demand:not(.standby)")
        .screenshot({ path: dir + "forecast-mobile.png" });
      if (process.env.TEST_ROADS) {
        for (const tab of [trainer, viewer]) {
          await tab.getByText(/Demand forecasts/).click();
          await tab.getByText("Coverage and standby planning").click();
          await tab.getByLabel("Planning forecast").selectOption(id);
        }
        await trainer.getByText("Manage standby sites").click();
        await trainer
          .getByText("Disable Market post", { exact: true })
          .waitFor();
        await trainer.getByText("Manage standby sites").click();
        await trainer.getByText("Compare four policies").click();
        await trainer
          .getByText("Four dispatch policies", { exact: true })
          .waitFor();
        assert(
          await trainer.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        );
        // The result renders before the refreshed catalog contains its ID.
        await trainer
          .getByLabel("Saved comparisons")
          .locator("option:checked:not([disabled])")
          .waitFor({ state: "attached" });
        const study = await trainer
          .getByLabel("Saved comparisons")
          .inputValue();
        await viewer.getByText("Coverage and standby planning").click();
        await viewer.getByText("Coverage and standby planning").click();
        await viewer.getByLabel("Saved comparisons").selectOption(study);
        await viewer.getByText("Six-minute coverage by zone").click();
        assert.equal(
          await viewer.locator(".standby .errorsTable tbody tr").count(),
          19,
        );
        await viewer
          .locator(".standby .study")
          .screenshot({ path: dir + "policies.png" });
        const driver = await login("driver");
        await driver.locator(".duty").waitFor();
        if (await driver.getByText("Start shift").count())
          await driver.getByText("Start shift").click();
        // Plan tokens include the last committed fleet position.
        const moved = driver.waitForResponse(
          (r) =>
            r.url().endsWith("/shift/move") && r.request().method() === "POST",
        );
        await driver.getByText("Update position").click();
        assert.equal((await moved).status(), 200);
        await viewer.getByText("Analyze coverage").click();
        const decision = viewer.waitForResponse(
          (r) =>
            r.url().endsWith("/standby/decision") &&
            r.request().method() === "POST",
        );
        await viewer.getByText("Reject plan").click();
        assert.equal((await decision).status(), 200);
        await viewer.getByText(/Plan rejected/).waitFor();
        await viewer.getByText("Analyze coverage").click();
        await viewer
          .getByLabel("Destination for RG-01")
          .selectOption({ label: "Central station" });
        await viewer
          .locator(".standby .candidate strong")
          .filter({ hasText: "Central station" })
          .waitFor();
        await viewer
          .locator(".standby .study")
          .first()
          .screenshot({ path: dir + "coverage.png" });
        await viewer.getByText("Approve moves").click();
        await driver.getByText("Confirm simulated arrival").click();
        await driver
          .getByText("Confirm simulated arrival")
          .waitFor({ state: "detached" });
        await driver.getByText("End shift").click();
        await driver.getByText("Start shift").waitFor();
        await driver.close();
        console.log(
          "Standby review, modification, approval, arrival and four policy study passed",
        );
      }
      await trainer.close();
      await viewer.close();
      console.log(
        "Training, forecast notification, replay, mobile layout and accuracy passed",
      );
    }
    if (process.env.TEST_ROADS) {
      const lab = await login("admin");
      await lab.getByText(/Simulation lab/).click();
      await lab.getByText("Compare two calls").click();
      const rehearsal = lab.locator(".drill");
      await rehearsal.getByText("Send first · Clock Tower").click();
      for (let i = 0; i < 3; i++)
        await rehearsal.getByText("Next event").click();
      await rehearsal
        .getByText("+60 sec · Position stale", { exact: true })
        .waitFor();
      await rehearsal.getByText("Isolate standby placement").click();
      await rehearsal.getByText(/332 sec/).waitFor();
      await rehearsal.getByText("Restart exercise").click();
      await lab.getByText("Generate scenario").click();
      await lab.getByText("Step", { exact: true }).click();
      await lab.getByText(/Call 2 of 30/).waitFor();
      await lab.getByText("Play", { exact: true }).click();
      await lab.getByText(/Call 3 of 30/).waitFor();
      await lab.getByText("Pause", { exact: true }).click();
      await lab.getByLabel("Branch from this call").selectOption("outage");
      await lab
        .locator(".playback p")
        .filter({ hasText: "Unit 1 unavailable" })
        .waitFor();
      await lab.getByText("Show final results").click();
      await lab.getByText(/Call 30 of 30/).waitFor();
      await lab.setViewportSize({ width: 1150, height: 900 });
      await lab.locator(".lab").screenshot({ path: dir + "simulation.png" });
      await lab.close();
      console.log("Playback and outage comparison passed");
    }
    const hospital = await login("hospital"),
      medic = await login("paramedic");
    if (process.env.TEST_HTTPS) {
      const request = medic
        .getByRole("button", { name: "Request capacity confirmation" })
        .first();
      await request.click();
      await medic.getByRole("button", { name: "Request sent" }).waitFor();
      await hospital.locator(".dispatchInbox summary").click();
      await hospital
        .getByText("Confirm hospital capacity", { exact: true })
        .waitFor();
    }
    await hospital.locator("[name=beds]").fill("4");
    await hospital.locator("[name=icu]").fill("2");
    await hospital.locator("[name=ventilators]").fill("1");
    await hospital.getByText("Publish capacity").click();
    await hospital.getByText(/Simulated facility.*Current/).waitFor();
    if (process.env.TEST_HTTPS)
      await hospital
        .getByText("Confirm hospital capacity", { exact: true })
        .waitFor({ state: "detached" });
    const citizen = await login("citizen"),
      dispatcher = await login("dispatcher"),
      driver = await login("driver");

    await dispatcher.locator(".geoMark.facility").first().waitFor();
    await dispatcher.locator(".geoMark.station").first().waitFor();
    await dispatcher
      .getByLabel("Show hospitals and standby stations")
      .uncheck();
    await dispatcher
      .locator(".geoMark.station")
      .first()
      .waitFor({ state: "detached" });
    await driver.locator(".duty").waitFor();
    if (await driver.getByText("Start shift").count())
      await driver.getByText("Start shift").click();
    await driver.getByText("Update position").waitFor();
    await driver.locator("select").selectOption("D Ground");
    await driver.getByText("Update position").click();
    await dispatcher
      .getByText("RG-01 · Available", { exact: true })
      .first()
      .waitFor();
    await citizen.context().grantPermissions(["geolocation"], { origin: base });
    await citizen
      .context()
      .setGeolocation({ latitude: 31.42, longitude: 73.08 });
    await citizen.getByText("Use my GPS").click();
    await citizen.getByText("Confirm GPS pin").click();
    await citizen.getByText(/31.42000, 73.08000/).waitFor();
    await driver.context().grantPermissions(["geolocation"], { origin: base });
    await driver
      .context()
      .setGeolocation({ latitude: 31.427, longitude: 73.112, accuracy: 8 });
    await driver.getByText("Share live GPS").click();
    await dispatcher
      .locator(".control p")
      .filter({ hasText: /GPS .*8 m/ })
      .waitFor();
    const marker = dispatcher.locator(".geoMark.vehicle");
    await marker.waitFor();
    async function markerX(previous) {
      const deadline = Date.now() + 10000;
      while (Date.now() < deadline) {
        const box = await marker.boundingBox({timeout: 3000});
        if (box && box.width && (previous === undefined || Math.abs(box.x - previous)>10)) return box.x;
        await dispatcher.waitForTimeout(100);
      }
      assert.fail("Dispatcher marker did not render the expected position");
    }
    const start = await markerX();
    await driver
      .context()
      .setGeolocation({ latitude: 31.419, longitude: 73.096, accuracy: 6 });
    await dispatcher
      .locator(".control p")
      .filter({ hasText: /GPS .*6 m/ })
      .waitFor();
    await markerX(start);
    await driver.getByText("Stop sharing").click();
    const backup = process.env.TEST_ROADS
      ? await login("driver", "driver-rg-20@rescuegrid.test")
      : null;
    if (backup) {
      await backup.locator(".duty").waitFor();
      if (await backup.getByText("Start shift").count())
        await backup.getByText("Start shift").click();
      await backup.getByText("Update position").waitFor();
    }
    async function refreshedChoice(tab) {
      const moved = tab.waitForResponse(
        (r) =>
          r.url().endsWith("/shift/move") && r.request().method() === "POST",
      );
      await tab.getByText("Update position").click();
      const response = await moved;
      assert.ok(response.ok());
      const {
        fleet: [unit],
      } = await response.json();
      await dispatcher
        .locator('.control time[datetime="' + unit.located_at + '"]')
        .waitFor();
    }
    async function dispatch(reporter, guest) {
      if (guest) {
        await reporter.route(
          "**/guest/reports",
          async (route) => {
            await route.fetch();
            await route.abort();
          },
          { times: 1 },
        );
      }
      await reporter.getByText("Submit test report").click();
      if (guest) await reporter.getByText("Retry report").click();
      const receipt = reporter.getByText(/Test report #/);
      await receipt.waitFor();
      const ref = (await receipt.textContent()).match(/#\d+/)[0] + " ";
      if (!guest && backup) {
        const second = reporter.waitForResponse(
          (r) =>
            r.url().endsWith("/reports") && r.request().method() === "POST",
        );
        await reporter.getByText("Submit test report").click();
        const witness = (await (await second).json()).id;
        await dispatcher.getByText(/Duplicate review/).click();
        const merge = dispatcher.getByText(
          "Merge #" + witness + " into " + ref.trim(),
          { exact: true },
        );
        await merge.click();
        await dispatcher
          .getByText("Undo merge #" + witness, { exact: true })
          .click();
        await merge.click();
        await dispatcher
          .getByText("Undo merge #" + witness, { exact: true })
          .waitFor();
        await dispatcher.getByText(/Duplicate review/).click();
      }
      if (guest) await reporter.getByText("Track incident").click();
      const row = (tab) => tab.locator("article").filter({ hasText: ref });
      await dispatcher
        .locator(".queue button")
        .filter({ hasText: ref })
        .click();
      if (!guest && backup) await backup.getByText("Update position").click();
      const impactUrl = /\/plans\/\d+\?impact=1$/;
      if (guest && process.env.TEST_HTTPS) {
        await dispatcher.route(impactUrl, (r) =>
          r.fulfill({
            status: 503,
            json: { error: "Simulation optimizer offline" },
          }),
        );
      }
      if (guest) await dispatcher.getByLabel("monitor").check();
      if (backup && !guest)
        await dispatcher.getByLabel("Confirmed casualties").fill("2");
      await dispatcher.getByText("Verify report").click();
      await refreshedChoice(driver);
      if (backup && !guest) {
        if (process.env.TEST_FORECAST) {
          await dispatcher.getByText("Coverage and standby planning").click();
          await dispatcher.getByText("Analyze coverage").click();
          await dispatcher.getByText("Joint dispatch review").waitFor();
          assert.equal(
            await dispatcher
              .locator(".standby button")
              .filter({ hasText: /Confirm #/ })
              .count(),
            2,
          );
          await dispatcher.getByText("Coverage and standby planning").click();
        }
        await dispatcher.getByText("Assign RG-20").waitFor();
        const impact = dispatcher.locator(".control .impact");
        await impact.getByText("Compare zone impacts").click();
        await impact.getByLabel("Preview dispatch of").selectOption("RG-01");
        await impact.getByLabel("Inspect coverage zone").selectOption("1");
        assert.equal(await impact.locator(".heat g[role=button]").count(), 10);
        await impact
          .getByRole("button", { name: "Before dispatch", exact: true })
          .click();
        await impact
          .getByRole("button", { name: "After dispatch", exact: true })
          .click();
        if (process.env.TEST_FORECAST)
          await impact.getByText(/Coverage-aware choice/).waitFor();
        await impact.getByText("Compare zone impacts").click();
        await dispatcher
          .getByText("OSRM driving route", { exact: false })
          .waitFor();
        assert.ok(await dispatcher.getByText("Override RG-01").isDisabled());
        await dispatcher
          .getByLabel("Override or manual reason")
          .fill("Retain central coverage");
        await dispatcher.getByText("Show route").last().click();
        assert.equal(await dispatcher.getByText("Override RG-01").count(), 1);
        await dispatcher.locator(".control").scrollIntoViewIfNeeded();
        await dispatcher.screenshot({
          path: dir + "allocation.png",
          fullPage: true,
        });
        await dispatcher.getByText("Override RG-01").click();
        await dispatcher.getByText(/Assignment rationale.*RG-01/).click();
        await dispatcher
          .locator(".control .impact")
          .getByText(/Single review/)
          .waitFor();
        console.log(
          "Ten-zone coverage comparison, forecast alternative and reviewed override passed",
        );
      } else {
        const button = dispatcher.getByRole("button", {
          name: /^(Assign|Override) RG-01/,
        });
        await button.waitFor();
        if (guest && process.env.TEST_HTTPS) {
          assert.ok(await button.isDisabled());
          await dispatcher
            .getByText("Road comparison failed. Manual review required.")
            .waitFor();
        }
        if ((await button.textContent()).includes("Override"))
          await dispatcher
            .getByLabel("Override or manual reason")
            .fill("Manual simulation");
        await dispatcher.screenshot({
          path: dir + "control.png",
          fullPage: true,
        });
        await button.click();
      }
      if (!guest && backup) {
        await dispatcher
          .getByText("1 awaiting a unit", { exact: true })
          .waitFor();
        await dispatcher
          .locator(".slots button")
          .filter({ hasText: "Casualty 2" })
          .click();
        await refreshedChoice(backup);
        await dispatcher.getByText("Assign RG-20").click();
        await dispatcher.getByText(/2 requested .*2 active/).waitFor();
        await dispatcher
          .locator(".control")
          .screenshot({ path: dir + "coordination.png" });
        for (const label of [
          "Acknowledge mission",
          "Depart for scene",
          "Arrived at scene",
        ])
          await backup.getByText(label, { exact: true }).click();
        const med2 = await login(
          "paramedic",
          "paramedic-rg-20@rescuegrid.test",
        );
        await med2.getByText("Close without transport").click();
        await med2
          .getByLabel("Exercise reason")
          .fill("Second simulated mission ended");
        await med2.getByText("Record no transport").click();
        await backup.getByText("Confirm readiness").click();
        await med2.close();
        await dispatcher.getByText(/2 requested .*1 closed/).waitFor();
        console.log("Reviewed, reversed, merged and released second crew");
      }
      if (guest && process.env.TEST_HTTPS) {
        await dispatcher.unroute(impactUrl);
        await row(driver).getByText("Request dispatcher contact").click();
        await row(driver).getByText("Request sent").waitFor();
        assert.equal(await row(driver).count(), 1);
        await row(driver).getByText("Unable to respond").click();
        await row(driver)
          .getByLabel("Reason for recovery")
          .fill("Practice refusal");
        await row(driver).getByText("Decline mission").click();
        await dispatcher
          .getByText(/Practice refusal/)
          .first()
          .waitFor();
        await dispatcher.getByText("Release for reassignment").click();
        await dispatcher
          .getByLabel("Reason for recovery")
          .fill("Retry after confirmation");
        await dispatcher.getByText("Confirm release RG-01").click();
        await row(driver).waitFor({ state: "detached" });
        await refreshedChoice(driver);
        await dispatcher.getByText("Assign RG-01", { exact: true }).click();
        await driver.locator(".dispatchInbox summary").click();
        await driver.getByText("Mark read").first().click();
        console.log(
          "Decline, dispatcher release, reassignment and local inbox passed",
        );
      }
      await row(driver).getByText("Acknowledge mission").click();
      await (guest ? reporter : row(reporter).locator(".eyebrow"))
        .getByText(!guest && backup ? /Response in progress/ : /Acknowledged/)
        .waitFor();
      if (!guest)
        await reporter.screenshot({
          path: dir + "citizen.png",
          fullPage: true,
        });
      const press = (tab, text) =>
        row(tab).getByRole("button", { name: text, exact: true }).click();
      await press(driver, "Depart for scene");
      await press(driver, "Arrived at scene");
      if (guest) {
        await row(medic).getByText("Close without transport").click();
        await row(medic)
          .getByLabel("Exercise reason")
          .fill("Exercise ended at scene");
        await press(medic, "Record no transport");
      } else {
        await press(medic, "Request referral");
        await row(hospital)
          .getByLabel("Decline reason")
          .fill("Exercise intake paused");
        await press(hospital, "Decline referral");
        await dispatcher
          .locator(".failures")
          .getByText("Exercise intake paused")
          .waitFor();
        await dispatcher
          .locator(".failures")
          .getByText("Mark reviewed")
          .first()
          .click();
        await dispatcher
          .locator(".failures")
          .getByText("Exercise intake paused")
          .waitFor({ state: "detached" });
        await row(medic)
          .getByText(/Capacity age/)
          .first()
          .waitFor();
        const intake = hospital.locator("[name=services][value=beds]");
        await intake.uncheck();
        await hospital.getByText("Publish capacity").click();
        await row(medic)
          .getByText("Service unavailable here")
          .first()
          .waitFor();
        assert.ok(await row(medic).getByText("Request referral").isDisabled());
        await intake.check();
        await hospital.getByText("Publish capacity").click();
        await press(medic, "Request referral");
        await row(hospital).getByText("Accept referral").waitFor();
        await hospital.screenshot({
          path: dir + "hospital.png",
          fullPage: true,
        });
        await press(hospital, "Accept referral");
        await press(driver, "Start transport");
        await press(driver, "Arrived at hospital");
        await medic
          .getByLabel("Fictional reference SIM-")
          .fill("SIM-REHEARSAL");
        await press(medic, "Submit handover");
        await row(hospital)
          .locator(".actions")
          .getByText("Handover SIM-REHEARSAL", { exact: true })
          .waitFor();
        await press(hospital, "Confirm receipt");
      }
      await press(driver, "Confirm readiness");
      await (guest ? reporter : row(reporter).locator(".eyebrow"))
        .getByText(/Closed/)
        .waitFor();
    }
    await dispatch(citizen, false);
    if (backup) {
      await backup.getByText("End shift").click();
      await backup.getByText("Start shift").waitFor();
      await backup.close();
    }
    await citizen.close();
    await hospital.close();
    await page.goto(base + "/report");
    await page.locator(".maplibregl-canvas").waitFor();
    await page.getByText("Load OSM streets").waitFor();
    await page.context().grantPermissions([], { origin: base });
    await page.getByText("Use my GPS").click();
    await page.getByText(/Location unavailable|GPS unavailable/).waitFor();
    if (process.argv.includes("--streets")) {
      const tiles = page
        .waitForResponse(
          (r) =>
            r.url().startsWith("https://tile.openstreetmap.org/") && r.ok(),
          { timeout: 15000 },
        )
        .catch(() => null);
      await page.getByText("Load OSM streets").click();
      console.log("OSM tile fetched:", Boolean(await tiles));
      if (await page.getByText("Local grid").count())
        await page.getByText("Local grid").click();
    }
    await page
      .locator(".maplibregl-canvas")
      .click({ position: { x: 75, y: 130 } });

    await page.locator('input[value="Manual pin"]').waitFor();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
    await page.screenshot({ path: dir + "guest.png", fullPage: true });
    await dispatch(page, true);
    if (process.env.TEST_HTTPS) {
      await page.goto(base + "/report");
      await page.locator("[name=category]").selectOption("Fire");
      await page.getByText("Submit test report").click();
      await page.getByText("Track incident").click();
      await dispatcher.getByText("Ask reporter for landmark").click();
      await page
        .getByLabel("Dispatcher asks which landmark is closest")
        .selectOption("D Ground");
      await page.getByText("Send landmark").click();
      await dispatcher.getByText(/Reporter suggests/).waitFor();
      await dispatcher.getByText("Correct location", { exact: true }).click();
      await dispatcher.getByText("Apply location correction").click();
      await dispatcher.getByText(/Originally reported/).waitFor();
      assert.equal(await dispatcher.getByText("Verify report").count(), 0);
      await dispatcher.getByText("Close without dispatch").click();
      await page.getByText(/Closed/).waitFor();
      console.log(
        "Facility layers, services, capacity age, referral review and guest clarification, correction and review-only closure passed",
      );
    }
    await driver.getByText("End shift").click();
    await dispatcher.getByText("RG-01 · Off duty").waitFor();
    await medic.close();
    await driver.goto(base + "/admin");
    await driver.getByText(/belongs to another role/).waitFor();
    const admin = await login("admin");
    await admin.getByText("Operations audit").waitFor();
    await admin.getByText("Capacity published").first().waitFor();
    await admin.screenshot({ path: dir + "audit.png" });
    for (const tab of [dispatcher, admin]) {
      await tab.getByText("Analytics and reports", { exact: true }).click();
      const panel = tab.locator(".reports");
      const btn = (label) =>
        panel.getByRole("button", { name: label, exact: true });
      if (process.env.TEST_ROADS && process.env.TEST_FORECAST) {
        await panel.getByLabel("Research study").selectOption({ index: 1 });
      }
      await btn("Generate report").click();
      await panel.locator(".reportKPIs").waitFor();
      await panel
        .getByLabel("My saved reports")
        .locator("option:checked:not([disabled])")
        .waitFor({ state: "attached" });
      const first = await panel.getByLabel("My saved reports").inputValue();
      assert.ok(first);
      if (tab === admin) {
        await tab.getByTitle("Switch theme").click();
        assert(
          await tab.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        );
      }
      await panel.screenshot({
        path: dir + (tab === admin ? "analytics-mobile" : "analytics") + ".png",
      });
      for (const title of ["Case history", "Ambulances", "Hospitals"]) {
        await btn(title).click();
        await panel.locator(".comparison tbody tr").first().waitFor();
      }
      if (process.env.TEST_ROADS && process.env.TEST_FORECAST) {
        await btn("Disruptions").click();
        await panel.getByText("Outage", { exact: true }).first().waitFor();
        await btn("Next").click();
        await panel.getByText("Page 2 of 2").waitFor();
        await btn("Paired runs").click();
        await panel.getByText("Page 1 of 4").waitFor();
      }
      if (tab === dispatcher) {
        for (const type of ["PDF", "Excel"]) {
          const download = tab.waitForEvent("download");
          await btn("Download " + type).click();
          const file = await download;
          assert.equal(await file.failure(), null);
          await file.saveAs(
            dir + "report." + (type === "PDF" ? "pdf" : "xlsx"),
          );
        }
      }
      await panel.getByLabel("Case status").selectOption("Closed");
      await btn("Generate report").click();
      await panel.getByText(/status Closed/).waitFor();
      await panel.getByLabel("My saved reports").selectOption(first);
      await panel
        .getByText("Snapshot #" + first + " ", { exact: false })
        .waitFor();
    }
    console.log(
      "Analytics charts, filters, replay, disruption tables, PDF and Excel passed",
    );
    assert.deepEqual(errors, []);
    console.log(
      "GPS, referral decision, handover, no transport and route denial passed",
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
