import { expect, test, type Page } from "@playwright/test";

const DANA = "Date,Sender,Receiver,Amount\n2026-01-01,Alice,Bob,100\n2026-01-02,Bob,Dana,90\n2026-01-03,Charlie,Alice,20\n";

const panel = (page: Page) => page.getByRole("complementary", { name: "Details" });

test("supplies: Bob's Jan 2 totals and the record behind each figure", async ({ page }) => {
  await page.goto("/studio?sample=supplies");
  const caption = page.getByRole("region", { name: "Caption" });
  await expect(caption).toContainText("Alice sent 100 to Bob");
  await expect(page.getByText("Transfers on Jan 1, 2026 · totals through this date")).toBeVisible();

  await page.getByRole("button", { name: "Jan 2, 2026", exact: true }).click();
  await expect(caption).toContainText("Bob sent 60 to Charlie");
  await page.getByRole("button", { name: /^Bob, Receiver and Sender/ }).click();

  const details = panel(page);
  await expect(details.getByText("Totals recorded in this file through Jan 2, 2026")).toBeVisible();
  await expect(details.getByText("An opening balance is not recorded")).toBeVisible();
  const received = details.locator(".totals__row", { hasText: "Received" });
  const sent = details.locator(".totals__row", { hasText: "Sent" });
  await expect(received).toContainText("100");
  await expect(sent).toContainText("60");

  await received.getByRole("button", { name: "Show Record 2" }).click();
  await expect(details.getByRole("heading", { level: 2 })).toHaveText("Bob · Received through Jan 2, 2026");
  await expect(details.getByRole("list", { name: "Calculation" })).toHaveText("100");
  await expect(details.getByRole("table")).toContainText("Record 2");
  await details.getByRole("button", { name: "← Back" }).click();
  await expect(details.getByRole("heading", { name: "Bob" })).toBeVisible();

  // The transfer on stage opens its own record.
  await page.getByRole("button", { name: "Bob sent 60 to Charlie. Show record" }).click();
  await expect(details.getByRole("table")).toContainText("Record 3");
});

for (const fileName of ["supplies-ledger.csv", "dana.csv"]) {
  test(`the Dana edit uploaded as ${fileName} shows Dana receiving 90`, async ({ page }) => {
    await page.goto("/studio");
    await page.getByTestId("file-input").setInputFiles({ name: fileName, mimeType: "text/csv", buffer: Buffer.from(DANA) });
    await expect(page.getByText("“Sender” and “Receiver” look like the two sides of a transfer.")).toBeVisible();
    await page.getByRole("button", { name: "Open theater" }).click();

    await page.getByRole("button", { name: "Jan 2, 2026", exact: true }).click();
    await expect(page.getByRole("region", { name: "Caption" })).toContainText("Bob sent 90 to Dana");
    await expect(page.getByRole("button", { name: "Bob sent 90 to Dana. Show record" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Dana,/ })).toBeVisible();

    await page.getByRole("button", { name: /^Bob,/ }).click();
    const sent = panel(page).locator(".totals__row", { hasText: "Sent" });
    await expect(sent).toContainText("90");
    await sent.getByRole("button", { name: "Show Record 3" }).click();
    const table = panel(page).getByRole("table");
    await expect(table).toContainText(fileName);
    await expect(table).toContainText("Dana");
    await expect(table).toContainText("90");

    await page.getByRole("button", { name: "Jan 3, 2026", exact: true }).click();
    await expect(page.getByRole("button", { name: /^Charlie,/ })).toBeVisible();
  });
}

test("reduced motion shows the same transfer facts without moving parcels", async ({ page }) => {
  await page.goto("/studio?sample=supplies");
  await expect(page.locator(".token").first()).toBeVisible();
  await page.getByLabel("Reduce motion").check();
  await expect(page.locator(".token").first()).toBeHidden();
  await expect(page.getByRole("button", { name: "Alice sent 100 to Bob. Show record" })).toBeVisible();
  await expect(page.locator(".transfer .link__label")).toHaveText("100");
});

test("seeking back from the end removes later transfers and totals", async ({ page }) => {
  await page.goto("/studio?sample=supplies");
  await page.getByRole("button", { name: "Jan 3, 2026", exact: true }).click();
  await page.getByRole("button", { name: /^Alice,/ }).click();
  await expect(panel(page).locator(".totals__row", { hasText: "Received" })).toContainText("20");
  await page.getByRole("button", { name: "Jan 1, 2026", exact: true }).click();
  await expect(panel(page).locator(".totals__row", { hasText: "Received" })).toContainText("None recorded");
  await expect(page.getByRole("button", { name: /^Charlie,/ })).toHaveCount(0);
});
