import { expect, test } from "@playwright/test";

test("play the employee sample, inspect the Jan 5 transfer and Alice", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Play", exact: true }).first().click();

  // Opens paused on the first moment with the recorded caption.
  await expect(page.getByRole("heading", { name: "Employee activity" })).toBeVisible();
  await expect(page.getByText("Alice · Joined · Sales")).toBeVisible();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();

  // Play advances on its own and stops on the last moment.
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByText("Alice · Transferred · Research")).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();

  // The event opens CSV record 4 with its raw values.
  await page.getByRole("button", { name: "Show Record 4" }).click();
  const panel = page.getByRole("complementary", { name: "Details" });
  await expect(panel.getByRole("heading", { name: "Alice · Transferred · Research" })).toBeVisible();
  await expect(panel.getByRole("table")).toContainText("Record 4");
  await expect(panel.getByRole("table")).toContainText("Transferred");

  // Seek to Jan 2 and select Alice: only her Jan 1 activity.
  await page.getByRole("button", { name: "Jan 2, 2026", exact: true }).click();
  await page.getByRole("button", { name: /^Alice, Employee/ }).click();
  await expect(panel.getByRole("heading", { name: "Alice" })).toBeVisible();
  await expect(panel.getByText("Recorded activity through Jan 2, 2026")).toBeVisible();
  await expect(panel.locator(".history li")).toHaveCount(1);

  // At Jan 5 her history has both activities.
  await page.getByRole("button", { name: "Jan 5, 2026", exact: true }).click();
  await expect(panel.locator(".history li")).toHaveCount(2);
});

test("keyboard: seek, select a character, open evidence, and go back", async ({ page }) => {
  await page.goto("/studio?sample=employee");
  await expect(page.getByText("Alice · Joined · Sales")).toBeVisible();

  await page.getByRole("button", { name: "Next moment" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Alice · Transferred · Research")).toBeVisible();

  await page.getByRole("button", { name: /^Alice, Employee/ }).focus();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("complementary", { name: "Details" });
  await expect(panel.getByRole("heading", { name: "Alice" })).toBeFocused();

  await panel.getByRole("button", { name: "Show Record 4" }).focus();
  await page.keyboard.press("Enter");
  await expect(panel.getByRole("table")).toContainText("Record 4");

  await panel.getByRole("button", { name: "← Back" }).focus();
  await page.keyboard.press("Enter");
  await expect(panel.getByRole("heading", { name: "Alice" })).toBeVisible();
  await expect(page.getByText("Jan 5, 2026 · 3 of 3")).toBeVisible();
});

test("the downloadable sample is the file the app plays", async ({ page, request }) => {
  await page.goto("/");
  const link = page.getByRole("link", { name: /Download employee-activity\.csv/ });
  const href = await link.getAttribute("href");
  const body = await (await request.get(href!)).text();
  expect(body).toBe(
    "Date,Employee,Activity,Department\n2026-01-01,Alice,Joined,Sales\n2026-01-02,Bob,Joined,Finance\n2026-01-05,Alice,Transferred,Research\n",
  );
});
