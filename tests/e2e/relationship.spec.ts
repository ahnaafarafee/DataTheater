import { expect, test } from "@playwright/test";

test("trade: yearly weights, a first-recorded link, and the 130% calculation", async ({ page }) => {
  await page.goto("/studio?sample=trade");
  const caption = page.getByRole("region", { name: "Caption" });

  await expect(page.getByText("Observations in 2024")).toBeVisible();
  await expect(caption).toContainText("Bangladesh → Germany · 100 crates");
  await expect(caption).not.toContainText("Japan");
  await expect(page.getByRole("button", { name: /^Japan,/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Next moment" }).click();
  await expect(caption).toContainText("Bangladesh → Germany · 230 crates");
  await expect(caption).toContainText("Bangladesh → Japan · 80 crates");
  await expect(caption).toContainText("Bangladesh → Japan first recorded here (2025).");
  await expect(page.getByRole("button", { name: /Bangladesh to Japan · 80 crates, first recorded here/ })).toBeVisible();

  await caption.getByRole("button", { name: "Show the calculation" }).click();
  const panel = page.getByRole("complementary", { name: "Details" });
  await expect(panel.getByRole("heading", { level: 2 })).toHaveText(
    "Bangladesh → Germany rose from 100 to 230 crates (+130, +130%) between 2024 and 2025.",
  );
  await expect(panel.getByRole("list", { name: "Calculation" })).toContainText("230 − 100 = 130");
  await expect(panel.getByRole("list", { name: "Calculation" })).toContainText("130 ÷ 100 × 100 = 130%");
  await expect(panel.getByRole("heading", { name: "Earlier · 2024" })).toBeVisible();
  await expect(panel.getByRole("table").nth(0)).toContainText("Record 2");
  await expect(panel.getByRole("table").nth(1)).toContainText("Record 3");
});

test("trade: selecting a country shows only that year's connections", async ({ page }) => {
  await page.goto("/studio?sample=trade");
  await page.getByRole("button", { name: /^Bangladesh,/ }).click();
  const panel = page.getByRole("complementary", { name: "Details" });
  await expect(panel.getByText("Connections recorded in 2024")).toBeVisible();
  await expect(panel.locator(".history li")).toHaveCount(1);
  await page.getByRole("button", { name: "2025", exact: true }).click();
  await expect(panel.getByText("Connections recorded in 2025")).toBeVisible();
  await expect(panel.locator(".history li")).toHaveCount(2);
  await expect(panel).toContainText("Outgoing");
});

test("partnerships: an undated, undirected network with no playback or arrows", async ({ page }) => {
  await page.goto("/studio?sample=partnerships");
  await expect(page.getByText("All recorded links (undated)")).toBeVisible();
  await expect(page.getByText("3 connections among 4 names")).toBeVisible();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toHaveCount(0);
  await expect(page.getByRole("slider")).toHaveCount(0);
  await expect(page.locator("line[marker-end]")).toHaveCount(0);

  await page.getByRole("button", { name: /^Harbor Works and Lumen Labs · 2 records/ }).click();
  const panel = page.getByRole("complementary", { name: "Details" });
  await expect(panel.getByRole("table")).toHaveCount(2);
  await expect(panel.getByRole("table").nth(0)).toContainText("Record 2");
  await expect(panel.getByRole("table").nth(1)).toContainText("Record 3");
});

test("opaque headers can be assigned by hand to build a network", async ({ page }) => {
  await page.goto("/studio");
  await page.getByTestId("file-input").setInputFiles({
    name: "x.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("X1,X2\nAda,Grace\nGrace,Linus\n"),
  });
  await expect(page.getByText("couldn’t tell which columns play which roles")).toBeVisible();
  await expect(page.getByRole("button", { name: "Open theater" })).toBeDisabled();
  await page.getByLabel(/^Source/).selectOption({ label: "X1" });
  await page.getByLabel(/^Target/).selectOption({ label: "X2" });
  await page.getByRole("button", { name: "Open theater" }).click();
  await expect(page.getByText("2 connections among 3 names")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Grace and Linus/ })).toBeVisible();
});
