# DataTheater

Open a spreadsheet and watch its rows play out on a small stage. Every name, number, and caption links back to the row it came from.

- **Repository:** https://github.com/ahnaafarafee/DataTheater
- **Live app:** https://data-theater.vercel.app/
- **Demo video:** https://youtu.be/8S2iyyJ1hdc
- **Spec and steering:** [`.kiro/`](.kiro)

Uploaded files are read inside the browser tab. Their contents are never sent over the network, and reloading the page clears them.

## What it does

DataTheater is for someone who can read a spreadsheet but finds it hard to picture the people, connections, and changes across hundreds of rows. You open a file. DataTheater suggests what the rows describe, you confirm or correct the column roles, and the rows become a cast on a 2D stage. You can then:

- **read the overview**: a few sentences about the whole file (how many records, names, and dates; units; the most frequent values; the busiest date), each linked to the rows it counted, plus a legend under the stage that names every mark in your file's column names;
- **control time**: play, pause, step, replay, or jump to any date;
- **follow a character**: select a name to see what the file records about it up to the current moment;
- **explore a connection**: select a line or a moving parcel;
- **inspect the evidence**: every caption, total, and insight opens the original rows (all columns, as written) and shows its arithmetic.

There is no quiz, puzzle, or score. The stage stays the same; the file supplies the cast, the order of events, the quantities, and the words in the captions.

### Supported structures

| Structure | Required columns | Optional columns | On stage |
|---|---|---|---|
| **Events** | time, actor, action | subject (e.g. department), description | The actor and subject are highlighted at each moment. The action is shown exactly as written: "Alice · Shadowed · Research". |
| **Relationships** | source, target | period, weight, direction | Lines between pairs. Arrows appear only when you say the connection has a direction. With a period, each frame shows only that period's values. Without one, the whole network is shown at once with no playback. |
| **Transactions** | time, sender, receiver, amount | unit column, or one unit for every row | Parcels move from sender to receiver. Selecting a name shows Received and Sent totals through the current date, each linked to its rows. No balance is shown, because an opening balance isn't in the file. |

DataTheater recognizes the structure from header names, value types, and which columns appear together. It never uses the subject or the filename. It suggests a role only with evidence: a header that names it (`camelCase` and `snake_case` headers are split into words), or values that exactly one column could hold. A mostly blank column is never suggested for a required role. When it can't tell, it leaves the role open and says why, or suggests nothing at all, rather than guess. Every role on the mapping screen shows what its column holds (how many values, examples, and blanks), so assigning by hand is quick. Opaque headers such as `X1, X2` can be assigned by hand. When two readings fit (for example yearly exporter/importer totals), both are offered with a sentence about how each would look on stage.

### Try it

1. Open the app. The home page lists the three structures with the columns each needs, and every fictional sample under one of them. Press **Play** on a small sample: Employee activity, Trade connections, Partnerships, or Supplies ledger.
2. Press **Map and play** on a larger file: `company-activity.csv` (1,257 records), `global-trade.csv` (1,091), or `marketplace-ledger.csv` (3,484). These files carry no mapping. Each opens on the mapping screen with DataTheater's own suggestion, exactly as an upload would, and the home page lists it under the structure that suggestion names. They are deliberately messy: rows out of date order, day-first dates, comma-grouped numbers, blank values, mixed currencies, and extra columns.
3. Download `supplies-ledger.csv`, change record 3 to `2026-01-02,Bob,Dana,90`, and upload it from **Upload a spreadsheet**. Dana joins the cast, the Jan 2 parcel goes to her labeled 90, Bob's Sent total becomes 90, and record 3's evidence shows the new values. The filename makes no difference.
4. Upload [`public/samples/two-sheets.xlsx`](public/samples/two-sheets.xlsx) to try worksheet selection. Its "Team A" sheet has a title row above the table, so you choose which row holds the column names.
5. Under **Try these datasets**, open a real public file: Nobel laureates, character interactions from *A Song of Ice and Fire*, or UK government spending over £25,000. They are listed together, not under a structure, and each opens on the mapping screen with no preset mapping.

## Limits (first release)

| Area | Limit |
|---|---|
| File types | `.csv` and `.xlsx`. A CSV that isn't valid UTF-8 is read as Windows-1252 (common for older Excel exports) and flagged under "Worth checking". Older `.xls` files get a "save as .xlsx or .csv" message. One worksheet at a time. |
| Size | 5 MB per file and 5,000 data rows per table. These are product defaults, not hard technical limits. With 4× CPU throttling on a phone-sized viewport, a 5,000-row, 200-person ledger reached the mapping screen in 0.75 s, opened in 0.49 s, and stepped or selected in about 0.2 s. |
| Dates | ISO days (`2026-01-05`), four-digit years, typed Excel dates, and slashed dates once the day/month order is known (from the data or from your choice). Two-digit years (`04/03/24`) open only after you choose a century; it is never guessed. Times of day are not supported. A column must use one precision: all days or all years. Dates are never shifted by time zone. |
| Numbers | Plain or comma-grouped (`1,250.5`), optionally with a currency symbol (`£60,519.22`, `-£32.80`, `12 €`). The symbol is kept as written and becomes that row's unit; it is never turned into a currency code. Blank stays blank, never zero. Negative transfer amounts (refunds) block the file unless you tick "Show negative amounts as transfers in the other direction"; each reversed record is listed. |
| Incomplete rows | A record with a blank required value (such as a totals row at the bottom of an export) blocks the file unless you tick "Leave out records with a blank required value". Every left-out record is listed under "Worth checking". |
| Problems | Issues of one kind in one column are shown as one entry with its record count and the first examples, so every kind of problem is visible at once. |
| Names | Surrounding spaces are trimmed. Names that differ only by capitalization are flagged for review, not merged. |
| Insights | A relationship's change is compared only between consecutive periods with exactly one value each. A zero baseline gives no percentage. Several values in one period are listed, not combined. Different units are never added together. A period with more than 4 insights shows a short digest (how many rose and fell, the largest rise and fall); the full list opens in the side panel. |
| Large casts | Above 24 names, each moment is drawn as its own scene: up to 8 of its records (the selected name's first, fewer if they would crowd), the names they connect, and the selection. Positions are arranged per moment. The cast list, event list, and evidence always include everyone. |
| Not included | A measurements-over-time adapter (e.g. population by country and year), multiple stage designs, AI assistance ([planned next](#next-ai-assistance)), accounts, and saved sessions. |

## Next: AI assistance

This first release has no AI inside the app. Column suggestions come from fixed rules, so the same file always gets the same reading, and every fact on stage links back to its rows. The next step is AI on top of those rules, where they fall short:

- **Mapping:** suggest roles for headers the fixed English word lists miss, such as `amt` or `Empfänger`, and give the reason for each. You still confirm every role.
- **Questions:** ask in plain words ("What had Bob sent by Jan 2?"), and the AI uses the same controls you have: it selects Bob and moves the stage to Jan 2. The total is the engine's own, with its rows one click away.
- **Names:** point out names that may refer to the same entity, such as `Acme Ltd` and `ACME Limited`, for you to merge or keep apart. Today only names that differ by capitalization are flagged.

AI will only make suggestions and use the controls. Every caption, total, and insight will still be computed from the rows and link back to them. AI help will be off until you turn it on, and the app will show exactly what it would send before anything leaves the tab.

## Privacy

- Files are read with `File.arrayBuffer()` and parsed in the tab. The app has no API routes, analytics, or error reporting, and it never writes row values to the console.
- The only network request the app code makes is loading a bundled sample from the same site. A Playwright test uploads a file containing a unique marker string and checks that no request URL or body contains it.
- Fonts are self-hosted by Next.js at build time. The production client bundles contain no references to font, analytics, or monitoring hosts.

## Running it

Requires Node.js 22.12+, 24, or 26+ (developed on Node 26).

| Command | Purpose |
|---|---|
| `npm ci` | Install exactly what `package-lock.json` lists |
| `npm run dev` | Dev server at http://localhost:3000 |
| `npm test` | Engine and studio-state tests (Vitest), once |
| `npm run test:e2e` | Builds, starts on port 3100, and runs the Playwright journeys on desktop and phone viewports. Run `npx playwright install chromium` first. |
| `npm run build` | Production build |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |

Deploying on Vercel needs no settings or environment variables.

SheetJS Community Edition 0.20.3 is vendored at [`vendor/xlsx-0.20.3.tgz`](vendor). It is the tarball from the official `cdn.sheetjs.com`; the `xlsx` package on npm is out of date. The browser loads it only when a file is actually a workbook.

## How it works

```
file bytes → import (PapaParse / SheetJS) → table with source references
           → profile (headers, value kinds, combinations) → suggested mapping → user confirms
           → validate every row → adapter (event | relationship | transaction) → TheaterModel
           → frame(model, moment) → SVG stage, captions, inspector
```

- `lib/datatheater/` is plain TypeScript with no React or Next.js. Only `lib/datatheater/import` knows about the parsers.
- The renderer receives a validated, frozen `TheaterModel` and a moment index. It never parses data or decides what a column means.
- View state (cursor, playback, selection, inspector) lives in one reducer, separate from the model. Each frame is computed from the model and cursor alone, so seeking backward or replaying cannot double-count anything.
- The same bytes and mapping always produce the same model, captions, and layout. CSV evidence uses logical record numbers (the header is record 1); Excel evidence uses the worksheet name and its real row number.

```
app/                      home page and /studio
components/               import, mapping, stage, playback, evidence, studio state
lib/datatheater/          import, profile, validate, adapters, insights, playback, layout, model
public/samples/           fictional files at the top level: 4 small samples with preset mappings, 3 larger ones with none (byte-identical to what the app plays)
public/samples/complex/   real public CSVs listed under "Try these datasets" (own licences, see SOURCES.md)
scripts/                  regenerates the two-sheet .xlsx fixture and the 3 larger samples (seeded, so byte-identical)
tests/engine, tests/studio   Vitest
tests/e2e                 Playwright
.kiro/                    steering, spec (requirements, design, tasks), hooks
```

## Release acceptance results

Checked on December 2, 2026 against the plan's release tests: 111 Vitest tests and 46 Playwright runs (23 journeys × desktop and Pixel 7 viewports), all passing. Re-run on December 3, 2026 after adding the overview, legend, and insight digest: 148 Vitest tests and 52 Playwright runs (26 journeys × 2 viewports), all passing.

| Test | Result | Where it is checked |
|---|---|---|
| Same file and mapping twice | Pass. The model, captions, layout, and source references are deep-equal. | `employee`, `relationship`, `transaction`, `profile` "is deterministic" tests |
| Reorder rows with different dates | Pass. Timeline and dated totals are unchanged, and evidence cites the rows' new positions. | `employee.test.ts`, `transaction.test.ts` "orders by date…" |
| Seek from the last to the first moment | Pass. Later cast, activity, and totals disappear; stepping and seeking reach identical frames. | `state.test.ts`, `transaction.spec.ts` "seeking back…" |
| Same-time events and duplicate transactions | Pass. They share one moment labeled as sharing a date, play in input order, and each record counts once. | `employee.test.ts`, `transaction.test.ts` |
| Opaque column names | Pass. `X1, X2` are assigned by hand and open a network. Swapping sender and receiver reverses transfers and totals. | `relationship.spec.ts`, `transaction.test.ts` |
| CSV quoting and XLSX with two worksheets | Pass. Quoted commas and line breaks stay in one field. Switching worksheets changes the cast and evidence labels. | `csv.test.ts`, `xlsx.test.ts`, `upload.spec.ts` |
| Missing weight, zero baseline, mixed units | Pass. "weight not recorded", no percentage from 0, and units totaled separately. | `relationship.test.ts`, `transaction.test.ts` |
| Undirected and undated links | Pass. A–B and B–A share one link with both records, with no timeline or arrows. | `relationship.test.ts`, `relationship.spec.ts` |
| An unrelated one-column file | Pass. It explains the three structures and links to the samples. | `profile.test.ts`, `studio.spec.ts` |
| The Dana edit | Pass, under both `supplies-ledger.csv` and `dana.csv`. | `transaction.test.ts`, `transaction.spec.ts` |
| Privacy and access | Pass. Marker-string network check, keyboard-only journeys, focus return, and a 375 px journey. | `upload.spec.ts`, `employee.spec.ts`, `studio.spec.ts` |
| Clean checkout | Pass. A fresh clone ran `npm ci`, `npm test`, `npm run lint`, and `npm run build` with no other steps. | Manual, Dec 2, 2026 |
| Deployment in a private window | _Pending deployment._ | |

## How Kiro was used

The project was built spec-first in Kiro:

1. **Interpretation before code.** Kiro read the brief and described what a player would see with each sample, then listed six ambiguities that would change the experience (for example, whether a department area should imply "currently in", and whether a 2024-only link should linger in 2025). Those decisions went into [`.kiro/steering/product.md`](.kiro/steering/product.md) before any code was written.
2. **Spec.** [`requirements.md`](.kiro/specs/datatheater/requirements.md) states what a user can see or do, with each sample turned into Given/When/Then checks. [`design.md`](.kiro/specs/datatheater/design.md) walks each sample through the model down to record IDs. [`tasks.md`](.kiro/specs/datatheater/tasks.md) ties each milestone to a visible result and its tests. When the implementation had to differ (for example, how readings are scored so yearly trade totals rank as a relationship), the design was updated in the same commit.
3. **Steering.** [`tech.md`](.kiro/steering/tech.md) holds the boundaries Kiro followed in every change: the engine never imports React, the renderer never parses data, and row values never reach the console.
4. **Hook.** [`.kiro/hooks/engine-tests-on-save.json`](.kiro/hooks) runs when an engine file is saved and has Kiro run the tests and fix any failure before finishing.

Bugs the tests caught during the build, all fixed:

- **A horizontal link could not be clicked.** An SVG line with only a stroke has a zero-height bounding box. Playwright found it on the `X1, X2` network, and links now have a polygon hit area.
- **Clicking a transfer hit the backdrop.** The amount label sat outside the transfer's hit area, so the middle of the element fell through to the stage background. The hit band now reaches the label.
- **The phone details sheet covered the timeline.** With details open, the date buttons were unreachable, so time could not move. The page now leaves room to scroll the stage and timeline above the sheet.
- **A worksheet whose table starts in column C** produced two blank leading columns. Edge columns that are empty in every row are now trimmed, while real row numbers are kept.

Several Playwright failures were in the tests themselves (a `Play` selector also matched `Replay`, and Bob's label reads "Receiver and Sender" because he first appears as a receiver). Those were fixed in the tests, not by changing the app.

## Third-party software

Next.js, React, PapaParse (MIT), SheetJS Community Edition (Apache-2.0, vendored unmodified), Vitest, and Playwright. The files at the top of `public/samples/` are fictional. `public/samples/complex/` holds real public CSVs, served by the app under "Try these datasets" and kept under their own licences; see [`public/samples/complex/SOURCES.md`](public/samples/complex/SOURCES.md).

## License

MIT. See [LICENSE](LICENSE).
