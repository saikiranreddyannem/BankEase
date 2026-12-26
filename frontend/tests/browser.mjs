import { chromium } from "playwright-core";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 870 } });
  p.setDefaultTimeout(7000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  const button = (name) => p.getByRole("button", { name, exact: true }).click();
  const field = (name, value) => p.locator('[name="' + name + '"]').fill(value);
  const shot = (name) => p.screenshot({ path: "../.local/" + name + ".png" });
  await p.goto("http://127.0.0.1:5186/");
  await p.getByText("Welcome back").waitFor();
  await p.evaluate(() => document.fonts.ready);
  await shot("signin");
  await button("New to BankEase? Create an account");
  const password = randomUUID(),
    email = randomUUID() + "@example.test";
  for (const [k, v] of Object.entries({
    email,
    password,
    first_name: "Kiran",
    last_name: "Demo",
    dob: "2000-02-10",
    phone_number: String(Math.floor(Math.random() * 1e11) + 900000000000),
    address: "Demo Road",
    city: "Ongole",
    state: "Andhra Pradesh",
    postal_code: "500001",
  }))
    await field(k, v);
  await button("Create account");
  await p.getByText("Hello, Kiran").waitFor();
  const account = () => p.locator(".balance p").first().textContent();
  const number = await account();
  async function submit() {
    await button("Review");
    await button("Confirm");
    await p.locator("dialog").waitFor({ state: "detached" });
    await p
      .getByRole("button", { name: "Refresh" })
      .evaluate((e) => e.disabled);
    await p.locator('button:has-text("Refresh"):enabled').waitFor();
  }
  for (const [name, amount] of [
    ["Deposit", "18000"],
    ["Withdraw", "2500"],
  ]) {
    await button(name);
    await field("amount", amount);
    await submit();
  }
  await button("Open account");
  await p.locator("[name=type]").selectOption("CURRENT");
  await submit();
  const other = await account();
  assert.notEqual(number, other);
  await p.locator(".tools select").selectOption({ index: 0 });
  await button("Transfer");
  await field("amount", "3000");
  await field("recipient", other);
  await submit();
  await p
    .locator(".balance h2")
    .getByText(/12,500/)
    .waitFor();
  await p.waitForTimeout(600);
  await shot("overview");
  for (const width of [320, 390, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 844 });
    await p.waitForTimeout(250);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Overflow " + width,
    );
    if (width === 390) await shot("mobile");
  }
  await p.getByRole("link", { name: "Transactions" }).click();
  const dl = p.waitForEvent("download");
  await button("CSV");
  assert((await dl).suggestedFilename().endsWith(".csv"));
  await p.getByRole("link", { name: "My profile" }).click();
  await field("city", "Guntur");
  await button("Save changes");
  await p.getByText("Profile updated.").waitFor();
  await field("current", password);
  await field("replacement", randomUUID());
  await button("Change password");
  await field("email", "admin@bankease.test");
  await field(
    "password",
    process.env.ADMIN_PASSWORD ||
      fs.readFileSync("../.local/admin-password", "utf8").trim(),
  );
  await button("Sign in");
  console.log(await p.locator("header").innerText());
  await p.getByRole("button", { name: "Accounts", exact: true }).click();
  await p.locator("input[type=search]").fill(number);
  await p.locator(".record select").selectOption("FROZEN");
  await button("Confirm");
  await p.locator("dialog").waitFor({ state: "detached" });
  await button("Admin log");
  await p.getByText(number, { exact: true }).first().waitFor();
  await button("Sign out");
  await p.getByText("Welcome back").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: registration, deposits, withdrawals, two accounts, transfer, CSV, profile, password, administrator, mobile widths",
  );
} catch (e) {
  console.log(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
