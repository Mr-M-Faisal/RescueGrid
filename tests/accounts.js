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
  const admin = await browser.newPage();
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const password = crypto.randomUUID(),
    next = crypto.randomUUID();
  const click = (page, name) =>
    page.getByRole("button", { name, exact: true }).click();
  async function signin(page, role, secret, address) {
    await page.goto(base + "/login?role=driver");
    await page.waitForFunction(
      () => document.querySelector("select")?.value === "driver",
    );
    await page.locator("select").selectOption(role);
    if (address) await page.locator("[name=account]").fill(address);
    await page.locator("[name=password]").fill(secret);
    await click(page, "Open dashboard");
    await page.getByText(/Live updates/).waitFor();
  }
  await signin(admin, "admin", process.env.DEMO_PASSWORD);
  await phone.goto(base + "/login?role=driver");
  await phone.waitForFunction(
    () => document.querySelector("select")?.value === "driver",
  );
  await click(phone, "Create citizen account");
  await phone.locator("[name=alias]").fill("phone-reader");
  await phone.locator("[name=next]").fill(password);
  await click(phone, "Register citizen");
  await phone.locator("[name=account]").waitFor();
  assert.equal(
    await phone.locator("[name=account]").inputValue(),
    "phone-reader@citizen.test",
  );
  await phone.locator("[name=password]").fill(password);
  await click(phone, "Open dashboard");
  await phone.waitForURL(base + "/citizen");
  await phone.getByText("Personal account", { exact: true }).waitFor();
  await click(phone, "Change password");
  await phone.locator("[name=current]").fill(password);
  await phone.locator("[name=next]").fill(next);
  await click(phone, "Save and sign out everywhere");
  await phone.waitForURL(base + "/login");
  await signin(phone, "registered", next, "phone-reader@citizen.test");
  const directory = admin.locator(".accountList");
  await admin
    .getByLabel("Search accounts, roles or organizations")
    .fill("phone-reader");
  await click(directory, "Suspend");
  await phone.getByRole("link", { name: "Sign in again" }).waitFor();
  assert.ok(await phone.evaluate(() => !sessionStorage.token));
  assert.equal(await phone.locator(".accountBox").count(), 0);
  await click(directory, "Restore access");
  await directory.getByText("Suspend", { exact: true }).waitFor();
  await signin(phone, "registered", next, "phone-reader@citizen.test");
  await click(phone, "Sign out");
  const panel = admin.locator(".accessPanel");
  await panel.getByText("Create fleet organization", { exact: true }).click();
  await panel
    .getByLabel("Fictional organization name")
    .fill("Northwest exercise team");
  await panel
    .getByRole("combobox", { name: "Service area" })
    .selectOption("West");
  await click(panel, "Add organization");
  await admin
    .locator("select[name=organization] option")
    .filter({ hasText: "Northwest exercise team" })
    .first()
    .waitFor({ state: "attached" });
  await panel.getByText("Provision staff", { exact: true }).click();
  await panel.locator("[name=alias]").fill("hospital-assistant");
  await panel.locator("[name=next]").fill(password);
  await click(panel, "Create staff account");
  await panel
    .getByRole("status")
    .getByText("hospital-assistant@staff.test", { exact: true })
    .waitFor();
  await signin(phone, "registered", password, "hospital-assistant@staff.test");
  await phone.waitForURL(base + "/hospital");
  await phone.getByText("Publish capacity", { exact: true }).waitFor();
  assert.equal(
    await phone
      .getByText("University Simulation Hospital", { exact: true })
      .count(),
    0,
  );
  await panel.getByText("Account settings", { exact: true }).click();
  await panel.getByLabel("Allow citizen signup").uncheck();
  await panel.getByLabel("New session length in hours").fill("2");
  await click(panel, "Save settings");
  await panel.getByRole("status").getByText("Saved", { exact: true }).waitFor();
  await click(phone, "Sign out");
  await click(admin, "Sign out");
  console.log(
    "Mobile signup, password change, live suspension, restoration, organization and hospital staff provisioning, search and settings passed",
  );
} finally {
  await browser.close();
}
