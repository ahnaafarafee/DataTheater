import { expect, test, type Page } from "@playwright/test";

const panel = (page: Page) => page.getByRole("complementary", { name: "Details" });

async function upload(page: Page, name: string, text: string) {
  await page.goto("/studio");
  await page.getByTestId("file-input").setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
  await page.getByRole("button", { name: "Open theater" }).click();
}

test("the overview describes the file in words and opens the records it counted", async ({ page }) => {
  await page.goto("/studio?sample=supplies");
  const details = panel(page);
  await expect(details.getByRole("button", { name: "Overview" })).toHaveAttribute("aria-pressed", "true");
  await expect(
    details.getByText("3 transfers among 3 names, on 3 dates from Jan 1, 2026 to Jan 3, 2026. No unit is recorded, so amounts are plain numbers."),
  ).toBeVisible();

  // The legend names each kind of mark with the file's own column names.
  const legend = page.getByRole("list", { name: "What the stage shows" });
  await expect(legend).toContainText("A name in “Sender” or “Receiver”");
  await expect(legend).toContainText("A transfer from “Sender” to “Receiver”, labeled with its “Amount”");

  await details.getByRole("button", { name: "Show all 3 records" }).click();
  await expect(details.getByRole("heading", { level: 2 })).toHaveText("All transfers");
  await expect(details.getByRole("table")).toHaveCount(3);
  await details.getByRole("button", { name: "Close" }).click();
  await expect(details.getByRole("heading", { name: "What this file records" })).toBeVisible();
});

test("the overview can move the stage to the busiest date", async ({ page }) => {
  await upload(page, "ledger.csv", "Date,Sender,Receiver,Amount\n2026-01-01,Ada,Bo,5\n2026-01-02,Bo,Cy,3\n2026-01-02,Cy,Ada,2\n2026-01-03,Ada,Cy,1\n");
  const details = panel(page);
  await expect(details.getByText("Busiest date: Jan 2, 2026 (2 transfers).")).toBeVisible();
  await details.getByRole("button", { name: "Go to Jan 2, 2026" }).click();
  await expect(page.getByText("Jan 2, 2026 · 2 of 3")).toBeVisible();
  await expect(page.getByRole("region", { name: "Caption" })).toContainText("Bo sent 3 to Cy");
});

// Six insights in 2025: two rises, a fall, no change, a first record, and two values for K → L.
const BUSY = `Year,Exporter,Importer,Crates
2024,A,B,100
2024,C,D,50
2024,E,F,10
2024,G,H,70
2024,K,L,9
2025,A,B,130
2025,C,D,20
2025,E,F,40
2025,G,H,70
2025,I,J,5
2025,K,L,1
2025,K,L,2
`;

test("a busy period gets a short reading, and every insight opens in the panel", async ({ page }) => {
  await upload(page, "busy-trade.csv", BUSY);
  await page.getByRole("button", { name: "2025", exact: true }).click();
  const caption = page.getByRole("region", { name: "Caption" });
  // Seven records make six connections: the count is of records.
  await expect(caption).toContainText("7 records share this period");
  await expect(caption).toContainText("4 connections have one recorded value in both 2024 and 2025: 2 rose, 1 fell, and 1 stayed the same.");
  await expect(caption).toContainText("Largest rise: A → B rose from 100 to 130 crates (+30, +30%) between 2024 and 2025.");
  await expect(caption).toContainText("Largest fall: C → D fell from 50 to 20 crates (−30, −60%) between 2024 and 2025.");
  await expect(caption.locator(".caption__insights li")).toHaveCount(5);

  await caption.getByRole("button", { name: "Show all 6 insights" }).click();
  const details = panel(page);
  await expect(details.getByRole("heading", { level: 2 })).toHaveText("Insights in 2025 (6)");
  await expect(details.locator(".history li")).toHaveCount(6);
  await details.getByRole("button", { name: "Show the calculation" }).first().click();
  await expect(details.getByRole("heading", { level: 2 })).toHaveText("A → B rose from 100 to 130 crates (+30, +30%) between 2024 and 2025.");
  await expect(details.getByRole("list", { name: "Calculation" })).toContainText("130 − 100 = 30");
  await details.getByRole("button", { name: "← Back" }).click();
  await expect(details.getByRole("heading", { level: 2 })).toHaveText("Insights in 2025 (6)");
});
