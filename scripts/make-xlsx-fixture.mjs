// Regenerates public/samples/two-sheets.xlsx (fictional data). Run: node scripts/make-xlsx-fixture.mjs
import { writeFileSync } from "node:fs";
import { utils, write } from "xlsx";

/** Excel serial for a calendar date, computed without any local time zone. */
const serial = (y, m, d) => Date.UTC(y, m - 1, d) / 86_400_000 + 25569;
const day = (y, m, d) => ({ t: "n", v: serial(y, m, d), z: "yyyy-mm-dd" });

// "Team A": a title row above the table, typed Excel dates, and one formula result.
const teamA = utils.aoa_to_sheet([
  ["Team A activity export"],
  [],
  ["Date", "Employee", "Activity", "Department"],
  [null, "Alice", "Joined", "Sales"],
  [null, "Bob", "Joined", "Finance"],
  [null, "Alice", "Transferred", null],
]);
teamA.A4 = day(2026, 1, 1);
teamA.A5 = day(2026, 1, 2);
teamA.A6 = day(2026, 1, 5);
teamA.D6 = { t: "s", v: "Research", f: 'CONCAT("Re","search")' };

// "Team B": a plain table with ISO text dates and a different cast.
const teamB = utils.aoa_to_sheet([
  ["Date", "Employee", "Activity", "Department"],
  ["2026-02-03", "Carmen", "Joined", "Design"],
  ["2026-02-04", "Dev", "Shadowed", "Design"],
]);

const wb = utils.book_new();
utils.book_append_sheet(wb, teamA, "Team A");
utils.book_append_sheet(wb, teamB, "Team B");
writeFileSync("public/samples/two-sheets.xlsx", write(wb, { type: "buffer", bookType: "xlsx" }));
console.log("wrote public/samples/two-sheets.xlsx");
