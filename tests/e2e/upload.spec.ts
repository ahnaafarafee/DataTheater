import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

const csv = (name: string, text: string) => ({ name, mimeType: "text/csv", buffer: Buffer.from(text, "utf8") });

async function upload(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
  await page.getByTestId("file-input").setInputFiles(file);
}

const RENAMED =
  "When,Staffer,What,Team\n2026-01-01,Alice,Joined,Sales\n2026-01-02,Bob,Joined,Finance\n2026-01-05,Alice,Transferred,Research\n";

test("an employee file with renamed headers works after mapping", async ({ page }) => {
  await page.goto("/studio");
  await upload(page, csv("staff-log.csv", RENAMED));

  await expect(page.getByRole("heading", { name: "Understand the table" })).toBeVisible();
  await expect(page.getByText("“Staffer”, “What”, and “When” look like who did what, and when.")).toBeVisible();
  await expect(page.getByLabel(/^Actor/)).toHaveValue("1");
  await expect(page.getByRole("region", { name: "Table preview" })).toContainText("Record 4");

  await page.getByRole("button", { name: "Open theater" }).click();
  await expect(page.getByText("Alice · Joined · Sales")).toBeVisible();
  await page.getByRole("button", { name: "Jan 5, 2026", exact: true }).click();
  await expect(page.getByText("Alice · Transferred · Research")).toBeVisible();
  await page.getByRole("button", { name: "Show Record 4" }).click();
  const panel = page.getByRole("complementary", { name: "Details" });
  await expect(panel.getByRole("table")).toContainText("staff-log.csv");
  await expect(panel.getByRole("table")).toContainText("Team");
});

test("a bad date names its record and blocks the theater until fixed", async ({ page }) => {
  await page.goto("/studio");
  await upload(page, csv("bad.csv", "Date,Employee,Activity\n2026-01-01,Alice,Joined\n2026-13-40,Bob,Joined\n"));

  const issues = page.getByRole("region", { name: "Needs attention" });
  await expect(issues).toContainText("Record 3 · Date");
  await expect(issues).toContainText("“2026-13-40”");
  await expect(issues).toContainText("Use a date like 2026-01-05");
  await expect(page.getByRole("button", { name: "Open theater" })).toBeDisabled();

  // Unassigning the action keeps the file and explains the new problem.
  await page.getByLabel(/^Action/).selectOption("");
  await expect(page.getByText("Choose a role")).toBeVisible();
  await expect(page.getByRole("region", { name: "Table preview" })).toContainText("2026-13-40");
});

test("a workbook asks for a worksheet, and a title row can be skipped", async ({ page }) => {
  const xlsx = readFileSync(join(process.cwd(), "public", "samples", "two-sheets.xlsx"));
  await page.goto("/studio");
  await upload(page, {
    name: "two-sheets.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: xlsx,
  });

  await expect(page.getByRole("heading", { name: "Choose a worksheet" })).toBeVisible();
  await page.getByRole("button", { name: "Use “Team B”" }).click();
  await page.getByRole("button", { name: "Open theater" }).click();
  await expect(page.getByText("Carmen · Joined · Design")).toBeVisible();
  await page.getByRole("button", { name: "Next moment" }).click();
  await expect(page.getByText("Dev · Shadowed · Design")).toBeVisible();
  await page.getByRole("button", { name: "Show Team B · row 3" }).click();
  await expect(page.getByRole("complementary", { name: "Details" }).getByRole("table")).toContainText("Team B · row 3");

  // The other worksheet has a title above its table.
  await page.getByTestId("file-input").setInputFiles({
    name: "two-sheets.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: xlsx,
  });
  await page.getByRole("button", { name: "Use “Team A”" }).click();
  await page.getByText("Column names are in").click();
  await page.getByRole("radio", { name: /Team A · row 3/ }).check();
  await expect(page.getByLabel(/^Actor/)).toHaveValue("1");
  await page.getByRole("button", { name: "Open theater" }).click();
  await expect(page.getByText("Alice · Joined · Sales")).toBeVisible();
  await expect(page.getByText("two-sheets.xlsx · Team A")).toBeVisible();
});

test("a failed upload keeps the previous theater available", async ({ page }) => {
  await page.goto("/studio?sample=employee");
  await page.getByRole("button", { name: "Jan 2, 2026", exact: true }).click();
  await upload(page, { name: "picture.csv", mimeType: "text/csv", buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 1]) });
  await expect(page.getByRole("alert").filter({ hasText: "not a CSV text file" })).toBeVisible();
  await page.getByRole("button", { name: "← Back to the current theater" }).click();
  await expect(page.getByText("Bob · Joined · Finance")).toBeVisible();
  await expect(page.getByText("Jan 2, 2026 · 2 of 3")).toBeVisible();
});

test("uploaded row contents never appear in a network request", async ({ page }) => {
  const sentinel = "Zq7SentinelValue";
  const leaks: string[] = [];
  page.on("request", (request) => {
    const body = request.postData() ?? "";
    if (request.url().includes(sentinel) || body.includes(sentinel)) leaks.push(request.url());
  });
  await page.goto("/studio");
  await upload(page, csv("private.csv", `Date,Employee,Activity\n2026-01-01,${sentinel},Joined\n`));
  await page.getByRole("button", { name: "Open theater" }).click();
  await expect(page.getByText(`${sentinel} · Joined`)).toBeVisible();
  await page.getByRole("button", { name: `Show Record 2` }).click();
  await page.waitForTimeout(500);
  expect(leaks).toEqual([]);
});
