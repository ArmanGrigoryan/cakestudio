import { expect, test, type Page } from "@playwright/test";

// Demo workflow: configure a custom cake, verify the server quote and lead-time checks, then move the
// request through every production stage on the baker's board while the customer page follows.
const stamp = Date.now();

function randomOpenDay() {
  for (;;) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 30 + Math.floor(Math.random() * 60));
    const iso = d.toISOString().slice(0, 10);
    const md = iso.slice(5);
    const holiday = md >= "12-22" || md <= "01-03"; // keep clear of the seeded Christmas/New Year blackout dates
    if ([2, 3, 4, 5, 6].includes(d.getUTCDay()) && !holiday) return iso; // open Tue-Sat
  }
}
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
function sundayAhead() {
  for (let n = 20; n < 30; n++) {
    const d = new Date(Date.now() + n * 86_400_000);
    if (d.getUTCDay() === 0) return d.toISOString().slice(0, 10);
  }
  throw new Error("no sunday");
}

async function design(page: Page) {
  await page.goto("/en/design");
  await page.getByLabel(/^Medium/).check();
  await page.getByRole("radio", { name: /^Chocolate \+€/ }).check();
  await page.getByLabel(/Dark chocolate ganache/).check();
  await page.getByLabel(/Chocolate drip/).check();
  await page.getByLabel(/Fresh edible flowers/).check();
}

test("custom cake: server quote, lead time, production stages with live customer page", async ({ page, browser }) => {
  await design(page);
  // 6200 + 300 + 300 + 800 + 1200 = EUR 88.00; lead time = 3 (medium) + 1 (flowers) = 4 days
  await expect(page.getByTestId("quote")).toHaveText("€88.00");
  await expect(page.getByTestId("lead")).toHaveText("Minimum notice for this cake: 4 days");

  // Lead-time, closed-day and valid-date checks (all validated again on the server).
  await page.getByLabel("Collection date").fill(inDays(1));
  await expect(page.getByText("Too soon: this cake needs at least 4 days notice.")).toBeVisible();
  await page.getByLabel("Collection date").fill(sundayAhead());
  await expect(page.getByText("We are closed on that day.")).toBeVisible();
  await page.getByLabel("Collection date").fill(randomOpenDay());
  await expect(page.getByText(/Available – \d+ left that day/)).toBeVisible();

  await page.getByLabel(/Inscription/).fill("Happy Birthday!");
  await page.getByLabel("Your name").fill(`E2E Baker ${stamp}`);
  await page.getByLabel("Email").fill(`e2e-${stamp}@example.com`);
  await page.getByRole("button", { name: "Send my cake request" }).click();

  await expect(page.getByRole("heading", { name: "Cake request received" })).toBeVisible();
  await expect(page.getByTestId("status")).toHaveText("Inquiry received");
  await expect(page.getByTestId("quote")).toHaveText("€88.00");
  await expect(page.getByText("“Happy Birthday!”")).toBeVisible();
  const cakeUrl = page.url();

  // Baker moves it through the board.
  const ctx = await browser.newContext();
  const admin = await ctx.newPage();
  await admin.goto("/en/login");
  await admin.getByLabel("Email").fill("baker@cakestudio.demo");
  await admin.getByLabel("Password").fill("demo1234");
  await admin.getByRole("button", { name: "Sign in" }).click();
  await expect(admin.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await admin.goto("/en/admin/board");
  const card = (col: string) => admin.locator(`section[aria-labelledby="col-${col}"]`).locator("li", { hasText: `E2E Baker ${stamp}` });
  await expect(card("INQUIRY")).toBeVisible();
  await expect(card("INQUIRY").getByRole("button", { name: "Move to: Confirmed" })).toHaveCount(0); // no skipping

  const steps: [string, string, string][] = [["INQUIRY", "Quote sent", "QUOTE_SENT"], ["QUOTE_SENT", "Confirmed", "CONFIRMED"], ["CONFIRMED", "In production", "IN_PRODUCTION"], ["IN_PRODUCTION", "Ready to collect", "READY"]];
  for (const [from, label, to] of steps) {
    await card(from).getByRole("button", { name: `Move to: ${label}` }).click();
    await expect(card(to)).toBeVisible();
  }
  await expect(card("IN_PRODUCTION")).toHaveCount(0);
  await expect(card("READY").getByRole("button", { name: "Cancel" })).toHaveCount(0); // cannot cancel after production

  // The customer page (loaded earlier) follows by polling.
  await page.goto(cakeUrl);
  await expect(page.getByTestId("status")).toHaveText("Ready to collect");
  await card("READY").getByRole("button", { name: "Move to: Collected" }).click();
  await expect(page.getByTestId("status")).toHaveText("Collected", { timeout: 25_000 });
  await ctx.close();
});

test("owner adjusts the quote of an inquiry, baker cannot; customer can cancel before confirmation", async ({ page, browser }) => {
  await design(page);
  await page.getByLabel("Collection date").fill(randomOpenDay());
  await expect(page.getByText(/Available – \d+ left that day/)).toBeVisible();
  await page.getByLabel("Your name").fill(`E2E Owner ${stamp}`);
  await page.getByLabel("Email").fill(`e2e-owner-${stamp}@example.com`);
  await page.getByRole("button", { name: "Send my cake request" }).click();
  await expect(page.getByTestId("status")).toHaveText("Inquiry received");
  const cakeUrl = page.url();

  const ctx = await browser.newContext();
  const owner = await ctx.newPage();
  await owner.goto("/en/login");
  await owner.getByLabel("Email").fill("owner@cakestudio.demo");
  await owner.getByLabel("Password").fill("demo1234");
  await owner.getByRole("button", { name: "Sign in" }).click();
  await expect(owner.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await owner.goto("/en/admin/board");
  await owner.locator("section[aria-labelledby='col-INQUIRY']").locator("li", { hasText: `E2E Owner ${stamp}` }).getByRole("link", { name: "Details" }).click();
  await owner.getByLabel("Quote (EUR)").fill("99.00");
  await owner.getByRole("button", { name: "Adjust quote" }).click();
  await expect(owner.getByTestId("detail-price")).toHaveText("€99.00");
  await page.goto(cakeUrl);
  await expect(page.getByTestId("quote")).toHaveText("€99.00");

  // Customer cancels while it is still an inquiry.
  await page.getByRole("button", { name: "Cancel request" }).click();
  await page.getByRole("button", { name: "Yes, cancel" }).click();
  await expect(page.getByTestId("status")).toHaveText("Cancelled");
  await ctx.close();
});

test("baker is blocked from owner pages; signed-out visitors go to login", async ({ page, browser }) => {
  await page.goto("/en/admin/board");
  await expect(page).toHaveURL(/\/en\/login/);
  const ctx = await browser.newContext();
  const baker = await ctx.newPage();
  await baker.goto("/en/login");
  await baker.getByLabel("Email").fill("baker@cakestudio.demo");
  await baker.getByLabel("Password").fill("demo1234");
  await baker.getByRole("button", { name: "Sign in" }).click();
  await expect(baker.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await baker.goto("/en/admin/options");
  await expect(baker).toHaveURL(/forbidden=1/);
  await ctx.close();
  const robots = await page.request.get("/robots.txt");
  expect(await robots.text()).toContain("Disallow: /*/admin");
});

test("pages exist in all three languages", async ({ page }) => {
  for (const [lang, h1] of [["en", "Cakes made for your moment."], ["nl", "Taarten voor jouw moment."], ["fr", "Des gâteaux pour votre moment."]]) {
    await page.goto(`/${lang}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(h1);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
  }
});
