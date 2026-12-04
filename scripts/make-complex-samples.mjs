// Generates the larger, messier fictional files listed on the home page, one per structure.
// They carry no mapping: each opens on the mapping screen exactly like an upload.
// Run: node scripts/make-complex-samples.mjs
// Output is deterministic (seeded), so the same files are produced every run.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = join(process.cwd(), "public", "samples");
mkdirSync(OUT, { recursive: true });

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const pad = (n) => String(n).padStart(2, "0");
const addDays = (date, days) => new Date(date.getTime() + days * 86_400_000);
const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const dmy = (d) => `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
const quote = (v) => {
  const s = String(v ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (header, rows) => [header, ...rows].map((r) => r.map(quote).join(",")).join("\n") + "\n";

// ---------------------------------------------------------------------------
// 1. Event: HR activity log. 60 people, 9 departments, ~2 years.
//    Exported grouped by person (not by date), so the engine has to sort it.
//    Mixes ISO dates with some DD/MM/YYYY dates, and has extra unmapped columns.
// ---------------------------------------------------------------------------
{
  const r = rng(11);
  const first = ["Alice", "Bob", "Chen", "Dana", "Emeka", "Farah", "Gustavo", "Hana", "Ivan", "Jia", "Kofi", "Leila", "Mateo", "Nadia", "Omar", "Priya", "Quinn", "Rafael", "Sofia", "Tariq", "Uma", "Viktor", "Wen", "Ximena", "Yusuf", "Zoë", "José", "Ayesha", "Björn", "Mei"];
  const last = ["Nair", "Okafor", "Rahman", "Silva", "Kowalski", "Haddad", "Tanaka", "Müller", "O'Brien", "Chowdhury"];
  const people = [];
  while (people.length < 60) {
    const name = `${pick(r, first)} ${pick(r, last)}`;
    if (!people.includes(name)) people.push(name);
  }
  const departments = ["Sales", "Finance", "Research", "Operations", "Legal", "Design", "Support", "Logistics", "People & Culture"];
  const actions = ["Shadowed", "Led workshop", "Filed report", "Mentored", "Presented", "Audited", "Visited", "Trained", "Reviewed"];
  const locations = ["Dhaka", "Chattogram", "Remote", "Sylhet", "Khulna"];
  const notes = [
    "",
    "",
    "Quarterly review, follow-up scheduled",
    'Asked for "more time" on the draft',
    "Covered for a colleague\nwhile they were away",
    "Two sessions, one cancelled",
    "Notes kept in shared drive",
  ];
  const rows = [];
  const start = Date.UTC(2024, 0, 8);
  for (const person of people) {
    let date = new Date(start + int(r, 0, 420) * 86_400_000);
    let dept = pick(r, departments);
    rows.push({ date, cells: [person, "Joined", dept, pick(r, notes), pick(r, locations)] });
    const end = Date.UTC(2026, 2, 31);
    while (true) {
      date = addDays(date, int(r, 5, 45));
      if (date.getTime() > end) break;
      const roll = r();
      if (roll < 0.06) {
        dept = pick(r, departments.filter((d) => d !== dept));
        rows.push({ date, cells: [person, "Transferred", dept, pick(r, notes), pick(r, locations)] });
      } else if (roll < 0.09) {
        rows.push({ date, cells: [person, "On leave", "", "", ""] });
        date = addDays(date, int(r, 20, 90));
        if (date.getTime() > end) break;
        rows.push({ date, cells: [person, "Returned", dept, "", pick(r, locations)] });
      } else if (roll < 0.1) {
        rows.push({ date, cells: [person, "Left", dept, pick(r, notes), ""] });
        break;
      } else {
        // Activities often touch another department.
        const where = r() < 0.7 ? dept : pick(r, departments);
        rows.push({ date, cells: [person, pick(r, actions), where, pick(r, notes), pick(r, locations)] });
      }
    }
  }
  // A few all-hands days where many people record something on the same date.
  for (const day of [Date.UTC(2025, 2, 17), Date.UTC(2025, 8, 23), Date.UTC(2026, 0, 14)]) {
    for (const person of people.slice(0, 18)) {
      rows.push({ date: new Date(day), cells: [person, "Attended all-hands", "People & Culture", "", "Dhaka"] });
    }
  }
  // Non-blocking review cases: one capitalization variant and one exact duplicate.
  const variant = people[3];
  rows.push({ date: new Date(Date.UTC(2025, 4, 20)), cells: [variant.toLowerCase(), "Filed report", "Finance", "", "Remote"] });
  rows.push({ ...rows[5] });
  const out = rows.map((row, i) => {
    // About 1 in 12 rows uses day-first slashes; days above 12 let the engine resolve the order.
    const text = i % 12 === 7 ? dmy(row.date) : iso(row.date);
    return [text, row.cells[0], row.cells[1], row.cells[2], row.cells[3], row.cells[4], `HR-${10000 + i}`];
  });
  writeFileSync(join(OUT, "company-activity.csv"), toCsv(["Date", "Employee", "Activity", "Department", "Notes", "Location", "Ticket"], out));
  console.log(`company-activity.csv: ${out.length} records, ${people.length} people`);
}

// ---------------------------------------------------------------------------
// 2. Relationship: yearly trade flows. 32 countries, 2014-2025.
//    Weights use thousands separators; some are blank (missing, not zero).
//    Some pairs have two records in one year (split shipments).
// ---------------------------------------------------------------------------
{
  const r = rng(22);
  const countries = ["Bangladesh", "Germany", "Japan", "Brazil", "Kenya", "India", "Vietnam", "Canada", "Mexico", "Egypt", "Norway", "Chile", "Turkey", "Indonesia", "Morocco", "Peru", "Poland", "Ghana", "Thailand", "Australia", "Nigeria", "Spain", "South Korea", "Argentina", "Côte d'Ivoire", "Sri Lanka", "Netherlands", "Philippines", "Ethiopia", "Colombia", "Malaysia", "Portugal"];
  const routes = ["", "", "Sea", "Sea", "Rail", "Air", "Sea, then rail", "Transshipped via Singapore"];
  const pairs = [];
  for (let i = 0; i < 140; i++) {
    const a = pick(r, countries);
    const b = pick(r, countries.filter((c) => c !== a));
    if (!pairs.some(([x, y]) => x === a && y === b)) pairs.push([a, b, int(r, 2014, 2021), int(r, 40, 9000)]);
  }
  const rows = [];
  for (const [a, b, from, base] of pairs) {
    let level = base;
    for (let year = from; year <= 2025; year++) {
      if (r() < 0.15) continue; // no observation that year
      level = Math.max(5, Math.round(level * (0.7 + r() * 0.65)));
      const weight = r() < 0.04 ? "" : level >= 1000 && r() < 0.5 ? level.toLocaleString("en-US") : String(level);
      rows.push([String(year), a, b, weight, pick(r, routes)]);
      if (r() < 0.05) rows.push([String(year), a, b, String(int(r, 10, 400)), "Second shipment"]);
    }
  }
  // Shuffle: real exports are rarely in time order.
  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  writeFileSync(join(OUT, "global-trade.csv"), toCsv(["Year", "Exporter", "Importer", "Containers", "Route"], rows));
  console.log(`global-trade.csv: ${rows.length} records, ${pairs.length} routes`);
}

// ---------------------------------------------------------------------------
// 3. Transaction: marketplace ledger. 150 accounts, Jan-Jun 2026, ~4,000 rows.
//    A few hub accounts move most of the volume. Per-row currency column,
//    decimal and comma-grouped amounts, bursts of many transfers on one day.
// ---------------------------------------------------------------------------
{
  const r = rng(33);
  const hubs = ["Central Escrow", "Harbor Wholesale", "Lumen Payments", "Quarry Co-op"];
  const accounts = [...hubs];
  for (let i = 1; accounts.length < 150; i++) accounts.push(`${pick(r, ["Shop", "Vendor", "Buyer", "Studio", "Farm"])} ${String(i).padStart(3, "0")}`);
  const currencies = ["USD", "USD", "USD", "EUR", "BDT", ""];
  const memos = ["", "", "Order payment", "Refund issued as new transfer", "Monthly fee", "Payout, batch 3", 'Invoice "INV-77" settled'];
  const rows = [];
  let date = new Date(Date.UTC(2026, 0, 1));
  const end = Date.UTC(2026, 5, 30);
  while (date.getTime() <= end && rows.length < 4000) {
    // Most days are quiet; month-end payout days are bursts.
    const isPayout = date.getUTCDate() === 28;
    const count = isPayout ? int(r, 60, 90) : int(r, 8, 26);
    for (let k = 0; k < count && rows.length < 4000; k++) {
      let from, to;
      if (isPayout) {
        from = pick(r, hubs);
        to = pick(r, accounts.slice(hubs.length));
      } else if (r() < 0.55) {
        from = pick(r, accounts.slice(hubs.length));
        to = pick(r, hubs);
      } else {
        from = pick(r, accounts);
        to = pick(r, accounts.filter((a) => a !== from));
      }
      const raw = r() < 0.08 ? int(r, 1000, 25000) + int(r, 0, 99) / 100 : int(r, 1, 999) + (r() < 0.5 ? int(r, 0, 99) / 100 : 0);
      const amount = raw >= 1000 && r() < 0.6 ? raw.toLocaleString("en-US", { minimumFractionDigits: 2 }) : String(raw);
      rows.push([iso(date), from, to, amount, pick(r, currencies), pick(r, memos), `TX-${200000 + rows.length}`]);
    }
    date = addDays(date, 1);
  }
  writeFileSync(join(OUT, "marketplace-ledger.csv"), toCsv(["Date", "From account", "To account", "Amount", "Currency", "Memo", "Reference"], rows));
  console.log(`marketplace-ledger.csv: ${rows.length} records, ${accounts.length} accounts`);
}
