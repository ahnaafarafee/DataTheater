import { expect, test } from "@playwright/test";

test("keyboard: focus returns to the figure after closing the inspector", async ({ page }) => {
  await page.goto("/studio?sample=supplies");
  const alice = page.getByRole("button", { name: /^Alice,/ });
  await alice.focus();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("complementary", { name: "Details" });
  await expect(panel.getByRole("heading", { name: "Alice" })).toBeFocused();
  await panel.getByRole("button", { name: "Close" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /^Alice,/ })).toBeFocused();
  await expect(page.getByText("Jan 1, 2026 · 1 of 3")).toBeVisible();
});

test("the cast list is searchable and includes names not yet on stage", async ({ page }) => {
  await page.goto("/studio?sample=supplies");
  const panel = page.getByRole("complementary", { name: "Details" });
  await panel.getByRole("button", { name: "Cast" }).click();
  await panel.getByLabel("Find a name").fill("cha");
  await expect(panel.locator(".cast__item")).toHaveCount(1);
  await expect(panel.locator(".cast__item")).toContainText("first recorded Jan 2, 2026");
  await panel.getByRole("button", { name: /Charlie/ }).click();
  await expect(panel.getByRole("heading", { name: "Charlie" })).toBeVisible();
  await expect(panel.getByText("Nothing is recorded for Charlie through Jan 1, 2026.")).toBeVisible();
});

test("the event list is a text version of the stage that can move time and open records", async ({ page }) => {
  await page.goto("/studio?sample=trade");
  const panel = page.getByRole("complementary", { name: "Details" });
  await panel.getByRole("button", { name: "Event list" }).click();
  await expect(panel.getByText("Bangladesh to Japan: 80 crates")).toBeVisible();
  await panel.locator("li", { hasText: "Bangladesh to Japan" }).getByRole("button", { name: "2025" }).click();
  await expect(page.getByText("2025 · 2 of 2")).toBeVisible();
  await panel.locator("li", { hasText: "Bangladesh to Japan" }).getByRole("button", { name: "Show Record 4" }).click();
  await expect(panel.getByRole("table")).toContainText("Japan");
});

test("a one-column file explains the supported structures", async ({ page }) => {
  await page.goto("/studio");
  await page.getByTestId("file-input").setInputFiles({ name: "names.csv", mimeType: "text/csv", buffer: Buffer.from("Name\nAda\nGrace\n") });
  await expect(page.getByText("This table doesn’t look like any structure DataTheater supports yet")).toBeVisible();
  await expect(page.getByRole("link", { name: "download a sample" })).toBeVisible();
});

test("a large cast is focused on stage while the full cast stays searchable", async ({ page }) => {
  const rows = Array.from({ length: 59 }, (_, i) => `2026-01-01,P${i},P${i + 1},${i + 1}`);
  await page.goto("/studio");
  await page.getByTestId("file-input").setInputFiles({
    name: "big.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(`Date,Sender,Receiver,Amount\n${rows.join("\n")}\n`),
  });
  await page.getByRole("button", { name: "Open theater" }).click();
  // One moment, a 59-step chain: the scene draws its first 8 transfers and the 9 names they connect.
  await expect(page.getByText("Showing 9 of 60 names and 8 of 59 records")).toBeVisible();
  await expect(page.locator(".stage .figure")).toHaveCount(9);
  const panel = page.getByRole("complementary", { name: "Details" });
  await panel.getByRole("button", { name: "Cast" }).click();
  await panel.getByLabel("Find a name").fill("P59");
  await panel.getByRole("button", { name: "P59" }).click();
  await expect(page.getByRole("button", { name: /^P59,/ })).toBeVisible();
});

test.describe("narrow screen", () => {
  test.use({ viewport: { width: 375, height: 740 } });

  test("details open as a sheet without losing the moment", async ({ page }) => {
    await page.goto("/studio?sample=supplies");
    await page.getByRole("button", { name: "Jan 2, 2026", exact: true }).click();
    await page.getByRole("button", { name: /^Bob,/ }).click();
    const panel = page.getByRole("complementary", { name: "Details" });
    await expect(panel.getByRole("heading", { name: "Bob" })).toBeInViewport();
    const box = await panel.boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(741);
    await expect(panel.locator(".totals__row", { hasText: "Sent" })).toContainText("60");
    await panel.getByRole("button", { name: "Close" }).click();
    await expect(page.getByText("Jan 2, 2026 · 2 of 3")).toBeVisible();
  });
});
