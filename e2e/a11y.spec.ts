import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function scan(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s) - ${v.nodes[0]?.target.join(" ")}`);
  expect(summary, `${label} axe violations`).toEqual([]);
}

const PAGES = [
  "/bg",
  "/en",
  "/bg/ai-transparency",
  "/en/ai-transparency",
  "/bg/privacy",
  "/en/privacy",
  "/bg/accessibility",
  "/en/accessibility",
  "/bg/staff/login",
];

for (const path of PAGES) {
  test(`axe ${path}`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await scan(page, path);
  });
}

test("axe 404 page", async ({ page }) => {
  const res = await page.goto("/bg/does-not-exist");
  expect(res?.status()).toBe(404);
  await page.getByRole("heading", { level: 1 }).waitFor();
  await scan(page, "404");
});

test("axe form with validation errors", async ({ page }) => {
  await page.goto("/bg");
  await page.getByRole("button", { name: "Изпрати запитването" }).click();
  await expect(page.locator("[aria-invalid='true']").first()).toBeVisible();
  await scan(page, "form errors");
});

test("axe form success state (API mocked)", async ({ page }) => {
  let hit = 0;
  await page.route("**/api/tickets", async (route) => {
    hit++;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, ticket: { number: "SD-999999", expectedResponse: "до 1 работен ден" } }),
    });
  });
  await page.goto("/bg");
  await page.locator("#name").fill("Мария Петрова");
  await page.locator("#email").fill("maria.petrova@example.com");
  await page.locator("#orderNumber").fill("HT-10421");
  await page.locator("#message").fill("Тестово запитване за проверка на достъпността.");
  await page.waitForTimeout(2500); // form token minimum age
  await page.getByRole("button", { name: "Изпрати запитването" }).click();
  await expect(page.locator("#success-title")).toBeVisible();
  expect(hit).toBe(1);
  await scan(page, "form success");
});

test("staff dashboard redirects signed-out users to login", async ({ page }) => {
  await page.goto("/bg/staff");
  await expect(page).toHaveURL(/\/bg\/staff\/login$/);
});
