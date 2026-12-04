# Design Document

## Overview

```
File bytes ─► import ─► RawTable ─► profile ─► MappingCandidate[] ─► (user confirms Mapping)
                                                                         │
                                   validate(RawTable, Mapping) ─► Issue[] or ValidRows
                                                                         │
                                   adapter(ValidRows) ─► TheaterModel ◄──┘
                                                                         │
             ViewState (cursor, playing, selection, inspector) + model ─► frame(model, cursor) ─► Stage (SVG)
```

Everything left of `Stage` lives in `lib/datatheater` as plain TypeScript with no React or Next.js imports. The studio (`app/studio`) is a client component that owns view state and calls the engine. Samples and uploads take the same path: a small sample is a static file fetched from `/public/samples` plus a preset `Mapping` and title. A larger sample has no mapping at all: the studio (`?file=<id>`) fetches its bytes, wraps them in a `File`, and hands it to the same `openFile` an upload uses, so it reaches the mapping screen with the profiler's suggestion. Home reads every bundled file at build time through the same reader, profiler, and engine, and lists it under its preset mapping's structure or, for a larger file, the structure the profiler suggests.

## Architecture

### Directory layout

```
app/
  layout.tsx, page.tsx            Home: one-sentence pitch, Upload, the three structures and their files (Play or Map and play, Download)
  studio/page.tsx                 Client workspace: import → map → theater
components/
  import/    DropZone, SheetPicker, HeaderRowPicker, TablePreview
  mapping/   MappingPanel, RoleSelect, CandidateChooser, IssueList
  stage/     Stage, EntityFigure, LinkLine, TransferToken, ContextArea, ScopeLabel, Legend
  playback/  Controls, Timeline, Caption
  evidence/  Inspector, RecordTable, ArithmeticView, CastList, EventList, Overview
lib/datatheater/
  import/    csv.ts, xlsx.ts (dynamic import), table.ts, limits.ts
  profile/   aliases.ts, valueKinds.ts, candidates.ts
  validate/  validate.ts, dates.ts, numbers.ts, names.ts
  model/     types.ts, entities.ts, timeline.ts, ids.ts, format.ts
  adapters/  event.ts, relationship.ts, transaction.ts, index.ts
  insights/  rules.ts, digest.ts, overview.ts
  playback/  frame.ts, totals.ts, history.ts, focus.ts, narration.ts, legend.ts
  layout/    layout.ts, style.ts
  samples.ts Sample registry: small samples (file path, title, preset mapping) and larger samples (no mapping)
public/samples/  employee-activity.csv, trade-connections.csv, partnerships.csv, supplies-ledger.csv, two-sheets.xlsx,
                 company-activity.csv, global-trade.csv, marketplace-ledger.csv (made by scripts/make-complex-samples.mjs)
tests/
  engine/    *.test.ts (Vitest)
  e2e/       *.spec.ts (Playwright)
```

### Privacy

- File contents are read with `File.arrayBuffer()` and never leave the tab. The app has no API routes that accept data, and no analytics or error-reporting SDKs.
- Sample files are fetched from the same origin as static assets. They're public fictional data.
- An e2e test uploads a file containing a sentinel string and asserts that no request URL or body contains it.

## Components and Interfaces

### Import (`import/`)

The source data types (`RawGrid`, `RawTable`, `SourceRef`) are under Data Models.

#### CSV (`import/csv.ts`)
Bytes are decoded as UTF-8 with a strict decoder. If they are not valid UTF-8, they are decoded as Windows-1252 (older Excel exports) and the grid and table carry `encoding: "windows-1252"`, which validation reports as an `encoding_fallback` review (R2.1). The same bytes always decode the same way. PapaParse with `header: false`, `skipEmptyLines: false`, BOM stripped. Each parsed row is one logical record, so a quoted line break never creates a second record. Numbering is `index + 1`. Rows whose cells are all blank after trimming are dropped after numbering.

#### XLSX (`import/xlsx.ts`)
SheetJS CE 0.20.3, vendored from the official `cdn.sheetjs.com` tarball (`vendor/xlsx-0.20.3.tgz`). It is loaded through the `import/sheetjs.ts` wrapper with a dynamic `import()`, only when the file bytes are a ZIP container. A CSV never downloads it. Read with `cellDates: false, cellFormula: true`. For each cell:
- `t === "n"` with a date number format (`SSF.is_date(z)`) → `SSF.parse_date_code(v)` → `{y,m,d}`. Nothing goes through `Date`, so there is no time-zone shift.
- Other `t === "n"` → number. `t === "s"`/`"b"` → text.
- A cell with `f` → a `formula` cell. Its `result` is the stored value if `v` is present.
- `text` is the formatted value `w` if present, otherwise `String(v)`.
- `row` is the worksheet's 1-based row from the decoded range, including any offset of the used range. `gridToTable` trims columns that are empty at the left and right edges, so a table starting in column C still maps cleanly.

#### Limits (`import/limits.ts`)
`MAX_BYTES = 5 * 1024 * 1024` is checked before parsing. `MAX_RECORDS = 5000` is checked after the header row is chosen. Both are exported constants described as product defaults.

### Profiling (`profile/`)

The `Mapping` it produces is under Data Models.

#### Evidence used
- **Header aliases** (`aliases.ts`): normalize the header (lowercase, punctuation and underscores to spaces, whitespace collapsed) and match whole words or phrases against a per-role list. Examples: time `date, when, year`; actor `employee, staffer, name`; action `activity, what, type`; subject `department, team`; source `exporter, origin, partner a, from`; target `importer, destination, partner b, to`; sender `sender, payer, shipper, from`; receiver `receiver, payee, to`; amount and weight `amount, quantity, value, count`. The full lists are in `aliases.ts`.
- **Sibling roles**: source ↔ sender, target ↔ receiver, weight ↔ amount, and time ↔ period. A header that matches a sibling's alias is a weaker hint. This is how "Exporter" can also serve as a transaction sender.
- **Value kinds** (`valueKinds.ts`): on up to 50 sample records, each column is classified as `date` (ISO, slashed, or typed Excel date), `year` (four digits from 1000 to 2999), `number`, `label`, or `empty`. Values with a leading zero, such as `0017`, are labels.
- **Column counts** (`valueKinds.ts`): every column also counts its blank cells and different values over all records. The mapping screen shows them under each assigned role, with examples (R3.11).
- **Header words**: `camelCase` headers are split into words before matching (`fromAccount` → "from account"), like `snake_case`.
- **Combinations** (`candidates.ts`): for each type, every role takes a free column in this order:
  1. a direct alias match;
  2. a sibling alias match whose values fit the role;
  3. for required roles, and for the optional period and weight, an unmatched column whose value kind fits, only when it is the only such column. With several, values cannot tell them apart, so the role is left open and the reasons list the columns that could fit.

  For a required role, a column blank in more than 10% of records (and in more than one) is skipped at every step, and the reasons say why: it would block most of the file. Each role uses a different column. A candidate may leave one required role open; with more, it is dropped. It needs a direct alias match on a required role. If no candidate is left, the table is `unresolved`, and the mapping screen says DataTheater won't guess.

#### Output
```ts
interface MappingCandidate { mapping: Mapping; sources: Partial<Record<Role, "alias" | "sibling" | "values">>;
  reasons: string[]; stageDescription: string; score: number }
interface ProfileResult { status: "candidates" | "unresolved" | "unsupported"; columns: ColumnProfile[]; candidates: MappingCandidate[] }
```
- **Sibling guard:** a sibling hint never takes a column whose header directly names another role of the same structure. "Supplier" is a relationship source, but in a transaction it directly names the receiver, so it is never read as the sender (R3.10).
- **Score:** per required role, 2 for a direct alias match and 1 for a sibling match; optional roles count half, and a required role left open costs 1. A year-only time costs a transaction 1 point and gives a relationship 1 point, because yearly figures read more like a measured connection. Ties follow the order transaction, event, relationship. The ordering is deterministic.
- **Year + Exporter + Importer + Crates:** relationship (score 6) ranks ahead of transaction (score 3). Both are shown, as "Suggested" and "Also fits".
- **Spending ledger** (Department family, Entity, Date, Expense type, Expense area, Supplier, Amount, Description): transaction (time = Date, receiver = Supplier, amount = Amount) ranks first, with Sender open because Entity and Expense area could both be the payer. Without Expense area, Entity is the only candidate and is suggested. Before the guard and the half weight, the event reading won on its optional Subject and Description matches.
- **Wide table with few header words** (a prize-winner list: id, firstname, surname, year, category, name, …): only "year" and "name" match, and "name" is blank in 26% of records. Every structure would leave two or more required roles open, so the table is `unresolved` instead of reading universities as actors.
- **No candidate:** the result is `unresolved` (manual mapping) when at least two columns hold values. Otherwise it is `unsupported`, and the user sees the three structures and a link to the samples.
- **Direction:** `directed` is true when an endpoint header contains a direction word (from, to, exporter, importer, sender, …). It is false for `Partner A/B` or opaque headers. The user can change it.
- **Unit:** taken from the quantity header. "Crates" becomes "crates" and "Amount (USD)" becomes "USD". Generic words (amount, value, quantity, total, count, …) give no unit. A unit the user types is never overwritten.
- **Role status:** each role in the mapping UI shows "Suggested", "Ready", "Choose a role", "Conflict", or "Optional". There are no confidence percentages.

### Validation (`validate/`)

```ts
interface Issue { code: IssueCode; column?: number; recordId?: RecordId; ref?: SourceRef;
  recordIds?: RecordId[];                 // reviews: every record the flag concerns, so it can be inspected
  found?: string; fix: string; blocking: boolean }
type ValidateResult = { ok: true; rows: ValidRow[]; reviews: Issue[] } | { ok: false; issues: Issue[]; total: number };
```
Validation checks every record. Blocking issues stop generation. Reviews (duplicates, case variants, formula provenance) are shown but do not block.

| Check | Rule |
|---|---|
| Role conflict | Two roles on one column → blocking, shown on both roles. |
| Required blank | Blank after trimming → `missing_value`, blocking. A blank optional weight becomes `null` (missing), never `0`. Once Period is assigned, a blank period is blocking: a dated theater cannot place an undated row. |
| Time (`dates.ts`) | Within one column, every value must have the same precision: day (`YYYY-MM-DD`, Excel date, or resolved slashed date) or year (`YYYY`). Mixed precision is blocking. Slashed dates: if any value has a first part over 12, the column is DMY. If any has a second part over 12, it's MDY. If both appear, it's blocking. If neither, `dateOrder` must be chosen and the issue is `ambiguous_date_order`. A slashed date with a two-digit year (`04/03/24`) needs `mapping.century` (19 or 20); without it, one column-level `two_digit_year` issue lists every such record. Column-level issues are reported together. Impossible dates (`2026-02-30`) are blocking. |
| Numbers (`numbers.ts`) | Accept `-?\d+(\.\d+)?` and `\d{1,3}(,\d{3})+(\.\d+)?`, or a typed number, with an optional currency symbol before or after (`£`, `$`, `€`, `¥`, `₹`, `৳`, …) and the sign on either side of a leading symbol. The symbol is kept on the row (`ValidRow.symbol`) and becomes its unit. The result must be finite. A negative transaction amount is blocking (`negative_amount_unsupported`) unless `mapping.reverseNegatives` is set; then it is kept and listed in a `reversed_negative` review. A negative relationship weight is allowed. |
| Incomplete records | With `mapping.skipIncomplete`, records with a blank required value (including a blank time or assigned period) are left out, their other per-record issues are dropped, and a `skipped_incomplete` review lists them. Column-level issues still block. If no record is left, `no_records` blocks. |
| Encoding | A table read as Windows-1252 adds an `encoding_fallback` review first. |
| Formula | Use the stored result. If a required cell has no result, it's blocking with the cell reference. Otherwise add a review noting the formula. |
| Names (`names.ts`) | Identity key = trimmed text, case-sensitive. Keys that differ only by case produce a `case_variant` review. They are not merged. |
| Duplicates | Records identical in every mapped role produce a `duplicate_rows` review. Both are kept. |
| Unsupported | With `unsupported` profiling and no manual mapping, a single issue explains the three structures. |

`validate/groups.ts` groups issues by code, column or role, and message, in first-seen order. Each group has its records and the first 3 examples (record and value found). Several sets of identical rows become one entry that counts the sets. The UI shows every group and the total count (R4.4).

Normalized time:
```ts
type TimeValue = { precision: "day"; key: number; label: string }   // key = days since 1970-01-01 (UTC arithmetic), label = "Jan 5, 2026"
               | { precision: "year"; key: number; label: string }; // key = year, label = "2025"
```

### Adapters (`adapters/`)

Shared steps: assign moments by grouping distinct `TimeValue.key`s in ascending order (stable for equal keys, keeping input order within a moment). Register entities in first-appearance order. Build captions with `format.ts`, which uses `Intl.NumberFormat("en-US")` for deterministic output.

- **event.ts**: each row becomes an `activity` event with actor, exact action text, an optional subject (context entity), and an optional description. Caption: `Actor · Action · Subject` or `Actor · Action`.
- **relationship.ts**: each row becomes an observation on its link. With a period, `moment` = the period's moment. Without one, `moments = []` and `moment = null`. Caption for a link in a frame: `Bangladesh → Germany · 230 crates` (or `A — B` when undirected). A missing weight reads "weight not recorded."
- **transaction.ts**: each row becomes a `transfer` event. Caption: `Alice sent 100 to Bob` (with the unit if set: `100 crates`; a currency symbol goes first: `£60,519.22`). The unit comes from the Unit column, else the symbol written in the amount (`unitWritten`), else the mapping's unit. With `reverseNegatives`, a negative amount becomes the positive amount from receiver to sender (`reversed`), captioned `B sent £50 to A (recorded as −£50 from A to B)`, so totals follow the money. Evidence still shows the record as written. On stage, a dashed arrow and an amount label carry the facts; the moving parcel is decoration. The parcels a moment draws (`parcels()` in `playback/focus.ts`: both ends drawn, not a self-transfer) start 0.7 s apart in input order, and playback holds a moment for `max(1.6 s, 0.9 s + 0.7 s × drawn parcels)` (`holdMs` in `components/stage/pacing.ts`). A transfer left out of a large-cast scene adds no gap and no wait. Reduced motion (the OS setting or the in-app toggle, kept across datasets) hides the parcels and leaves the trail and label.

### Insights (`insights/rules.ts`)

| Rule | Computation |
|---|---|
| Recorded activity / Transfer | The event caption itself. Evidence = its record. |
| `first_recorded_link` | For dated relationships, the earliest moment in which each link has an observation, when that moment is not the first one (in the first period every link is trivially first). Caption: "Bangladesh → Japan first recorded here (2025)." The stage tags the line "first recorded here" in that period. |
| `weight_change` | For each link, for each pair of consecutive dataset moments where the link has exactly one observation with a non-null weight in each and the units match: Δ = later − earlier, and % = Δ / earlier × 100 if earlier ≠ 0. If earlier is 0, report "from 0 to N (+N)" with no percentage. If a period has several observations, list them with no percentage. Attached to the later moment. |

Example arithmetic strings: `230 − 100 = 130`, `130 ÷ 100 × 100 = 130%`.

**Caption digest** (`insights/digest.ts`). A period with more than 4 insights shows a digest in the caption instead of the full list: "91 connections have one recorded value in both 2024 and 2025: 51 rose and 40 fell", the largest rise and the largest fall by absolute change (ties go to model order), and counts of connections first recorded here and of connections with several values. Each line cites its records, and the rise and fall open their calculations. "Show all N insights" opens the `insights` inspector for the current moment, ranked by `rankInsights`: changes by absolute size, then first records, then several values. An insight opened from that list has Back to it. The caption's shared-time label counts the moment's records, since one connection line can carry several.

**File overview** (`insights/overview.ts`). A few sentences about the whole model, in the side panel's Overview tab. Each fact lists the records it was counted from, and a fact about one date can move the stage there.
- Every type: records, names, and the time span ("on 591 dates from Jan 22, 2024 to Mar 28, 2026", "in 12 years from 2014 to 2025"). An undated network says it is shown at once.
- Events: the number of distinct Action and Subject values with the most frequent of each, blank subjects, the most active name, and the busiest date.
- Transactions: units (one sentence for a single unit, saying whether it came from a column, the header, or the mapping; otherwise each unit with its own records, largest group first, never added together), most transfers received and sent (counts, not sums), and the busiest date.
- Relationships: connections in the first and last period, the most connected name, the largest single recorded value, and missing weights ("shown as not recorded rather than 0").
- A "most" fact names at most 3 tied leaders. It is left out when the top count is 1, when every key ties, or when more than 3 tie.
- Review flags appear under "Worth checking" (the first 5, with the rest counted), each with the records in `Issue.recordIds`.

### Frames, totals, and history (`playback/`)

`frame(model, cursor)` is pure and cheap. It returns everything the stage draws for a moment:
```ts
interface Frame { scope: string; visibleEntities: EntityId[]; activeEntities: EntityId[];
  activeContexts: EntityId[]; links: { id: LinkId; observations: Observation[] }[];
  transfers: StageEvent[]; activities: StageEvent[]; insights: Insight[] }
```
- `visibleEntities` = entities with `firstMoment <= cursor`. For undated data, all of them.
- Relationship links = observations with `moment === cursor`. For undated data, every link with all its observations.
- `totals(model, entityId, cursor)` → per unit: `{ received, sent, receivedRecords, sentRecords }` over transfers with `moment <= cursor`. A self-transfer adds to both sides once. Different units are never added together. When there is more than one unit group, each is labeled with its unit and the inspector explains why there is no combined figure. A side with no records reads "None recorded", not 0. The totals inspector shows the scope, the sum (shortened past 12 terms), and every contributing record, 10 per page.
- `history(model, entityId, cursor)` → activities with `moment <= cursor` where the entity is the actor or subject.
- Because frames are computed from the model and the cursor alone, seeking backward or replaying cannot double-count anything.

Scope labels: "Observations in 2025", "Activity on Jan 5, 2026 · history through this date", "Transfers on Jan 2, 2026 · totals through this date", "All recorded links (undated)".

### Layout (`layout/`)

Deterministic and computed once per model.
- **Participants** (relationships, transactions): placed on an ellipse in first-appearance order, starting at the top and going clockwise. Two participants face each other left and right.
- **Events**: actors sit in rows of up to 8 across the upper stage. Contexts form rows of up to 6 labeled areas along the bottom. Both follow first-appearance order.
- **Large casts** (more than 24 participants): no fixed seat can stay readable, so each moment is drawn as its own scene. `playback/focus.ts` takes the frame's lines in caption order, the selection's own lines first, up to 8 (the number the caption lists), and fewer if they would not fit without crowding labels. It draws the names those lines connect plus the selection, at full size. `layout/scene.ts` arranges them deterministically. Event actors stand in rows of 5, ordered toward the context areas they name; context areas keep their fixed places. Transactions and relationships are drawn as left-to-right flows: each connected group is layered from senders to receivers, long flows wrap back, a name in every line of its group (a hub) gets senders on one side and receivers on the other, and groups are packed across the stage. Participant scenes have no spotlights, because everyone drawn is active. A selected name with no record in the frame is tagged "no record in this moment". Captions, the event list, and the cast list keep everything. The scope label reads, e.g., "Showing 13 of 150 names and 8 of 9 records. Select a name to put its records first."
- The stage uses a fixed `viewBox` (1000×600) and scales responsively, so resizing never moves entities relative to each other.
- **Legend** (`playback/legend.ts`): one line under the stage names each kind of mark in the file's column names: figure, context area, connector, spotlight, line or arrow, thickness, transfer trail, and parcel. A mark is listed only when the stage draws it: no arrow for undirected links, no thickness without a weight, and no spotlight in undated networks or large-cast transfer and connection scenes. The parcel entry hides with reduced motion. The home page preview has no legend.

### Studio state (`app/studio`)

One `useReducer` holds:
```ts
interface StudioState {
  pending: { token: number; grid?: RawGrid; table?: RawTable; candidates?: MappingCandidate[];
             mapping?: Mapping; validation?: ValidateResult; error?: string } | null;
  theater: TheaterModel | null;          // last successfully built model
  view: { cursor: number; playing: boolean; selection: Selection | null;
          inspector: InspectorTarget | null; reducedMotion: boolean };
}
```
- **Fresh visits (R1.6):** Next.js keeps visited routes mounted with React `<Activity>`, so the studio's workspace is keyed by `useRouter().bfcacheId`. A link or push navigation gets a new id and starts from its URL: the upload screen, a sample's first moment, or a larger file's mapping screen. Browser back and forward keep the id and show the theater the user left.
- Each new file gets a new `token`. Async results with an outdated token are discarded.
- `OPEN_THEATER` replaces `theater` and resets `view` to `{ cursor: 0, playing: false, selection: null, inspector: null }`. A failed import touches only `pending`, so the previous theater stays available.
- Playback: one `useEffect` keyed on `playing`, `cursor`, `selection`, and the model identity. It sets a single `setTimeout` for the moment's hold time (1.6 s, longer for a moment's drawn parcels; see Adapters) and dispatches `NEXT`. Reduced motion removes transitions, not reading time. `NEXT` clears `playing` when it reaches the last moment. Cleanup clears the timer on change and unmount.
- Opening any inspector (entity, records, insight, total) sets `playing: false` and keeps `cursor` and `selection` unchanged. The inspector remembers the element that opened it and returns focus there on close. If that element is gone, focus goes to the selected figure on stage.
- **Side panel:** the panel has an Overview tab (see Insights; selected whenever a new theater opens), a Cast tab (searchable, every entity, up to 60 per group before asking for a search), and an Event list tab. The event list is the whole theater as text (`playback/narration.ts`), with direction in words ("Bangladesh to Germany: 230 crates", "Harbor Works and Lumen Labs"), 40 lines per page. Each line can seek to its date and open its records.
- **Phones (up to 860 px):** details open as a bottom sheet (at most 50% of the screen height) over the page. The theater gains bottom padding so the stage and timeline can scroll above the sheet. The cursor never changes when the sheet opens or closes.
- Animations are CSS/SVG transitions driven only by the frame's contents, so they never feed back into state.

## Data Models

### Source data (`RawTable`)
```ts
type SourceRef =
  | { kind: "csv"; file: string; record: number }          // logical record, header = 1
  | { kind: "xlsx"; file: string; sheet: string; row: number }; // actual worksheet row

interface RawCell { text: string; typed?: TypedCell; formula?: string } // text is what the user sees
type TypedCell =
  | { t: "number"; value: number }
  | { t: "date"; y: number; m: number; d: number };          // Excel date, no time zone
// A formula cell keeps its formula in `formula`; `text`/`typed` hold the stored result, blank if none.

interface RawGrid { file: string; sheet?: string; rows: { ref: SourceRef; cells: RawCell[] }[] }

interface Column { index: number; header: string; display: string } // display disambiguates blanks/duplicates
interface RawRecord { id: RecordId; ref: SourceRef; cells: RawCell[] }
interface RawTable { file: string; sheet?: string; headerRef: SourceRef; columns: Column[]; records: RawRecord[] }
```
- `RawGrid` is the whole parsed sheet. Choosing a header row turns a grid into a `RawTable`. Records above the header row are dropped. Numbering always comes from the original file, never from the table's position.
- Entirely empty rows are dropped from `records`. Other rows keep their original `ref`.
- `RecordId` is `"r" + ordinal` within the table. It is stable for a given file and header row.
- Column `display`: the header if it's unique and non-blank, `"Column 3 (blank)"` if blank, `"Amount (column 4)"` if duplicated.

### Mapping
```ts
type DatasetType = "event" | "relationship" | "transaction";
type Role = "time" | "actor" | "action" | "subject" | "description"
          | "source" | "target" | "period" | "weight"
          | "sender" | "receiver" | "amount";

interface Mapping {
  type: DatasetType;
  roles: Partial<Record<Role, number>>;   // column index
  directed?: boolean;                     // relationship only
  unit?: { text: string; origin: "header" | "user" };
  dateOrder?: "DMY" | "MDY";              // only when slashed dates are ambiguous
  century?: 19 | 20;                      // only for two-digit years; never guessed
  reverseNegatives?: boolean;             // opt-in: a negative amount moves the other way
  skipIncomplete?: boolean;               // opt-in: leave out records with a blank required value
}
```
Required roles: event = time, actor, action. Relationship = source, target. Transaction = time, sender, receiver, amount. Transactions also take an optional `unit` column (aliases unit, currency, ccy, uom, measure) so each row can state its own unit. With a Unit column, a blank cell means "no unit recorded". Without one, `mapping.unit` applies to every row.

### Theater model (`model/types.ts`)

```ts
interface TheaterModel {
  title: string;
  type: DatasetType;
  table: RawTable;                       // raw records stored once
  mapping: Mapping;
  entities: Entity[];                    // sorted by first appearance, then id
  contexts: Entity[];                    // event subjects; separate namespace
  links: Link[];                         // relationship type
  events: StageEvent[];                  // event + transaction types, in timeline order
  moments: Moment[];                     // empty when undated
  insights: Insight[];
  layout: Record<EntityId, { x: number; y: number }>;
  reviews: Issue[];
}

interface Entity { id: EntityId; label: string; kind: "participant" | "context"; roleLabel: string; roleLabels: string[]; // headers that name it
  firstMoment: number | null; firstRecord: RecordId; style: StyleToken }

interface Link { id: LinkId; a: EntityId; b: EntityId; directed: boolean;
  observations: Observation[] }          // one per contributing record
interface Observation { recordId: RecordId; moment: number | null; weight: number | null; unit?: string }

interface StageEvent { id: string; recordId: RecordId; moment: number; order: number; // order = input order within moment
  kind: "activity" | "transfer";
  actor?: EntityId; action?: string; subject?: EntityId; description?: string;
  from?: EntityId; to?: EntityId; amount?: number; unit?: string; caption: string }

interface Moment { index: number; time: TimeValue; eventIds: string[]; recordIds: RecordId[]; sharedTime: boolean }

interface Insight { id: string; rule: "first_recorded_link" | "weight_change"; moment: number;
  caption: string; scope: string; values: Record<string, number | null>;
  arithmetic: string[]; recordIds: RecordId[] }
```
- `EntityId` = `"p:" + trimmed label` for participants, `"c:" + trimmed label` for contexts. A person and a department called "Research" stay distinct.
- An undirected `LinkId` uses the endpoint keys sorted by code-unit order, so A–B and B–A resolve to the same link. A directed `LinkId` is `a→b`.
- `style` is the FNV-1a hash of the id, taken modulo the palette length.
- The model is immutable once built (`Object.freeze` in development).
- A future measurement adapter adds a `measures` array and its own frame contents without changing `Entity`, `Moment`, `Insight`, or the evidence components.

## Correctness Properties

These invariants follow from the design for any file and mapping, not only the samples. The tests listed under each one check examples of it on fixtures and hand-written tables; they are not randomized property tests.

### Property 1: Same bytes and mapping, same theater
*For any* file and mapping, building the theater twice gives deep-equal models, captions, layout, and source references, and renaming the file changes no fact.

**Validates: Requirements 5.6, 11.6**

Checked by: "is deterministic and ignores the filename" (`employee.test.ts`), "filename does not affect any fact" (`transaction.test.ts`), and the determinism tests in `relationship.test.ts`, `profile.test.ts`, and `overview.test.ts`.

### Property 2: A frame depends only on the model and the cursor
*For any* model and moment k, the frame reached by stepping equals the frame reached by seeking to k, and moving back to an earlier moment shows only what was recorded by then: cast, highlights, histories, and totals.

**Validates: Requirements 6.3, 6.4**

Checked by: "reaches the same frame by stepping or by seeking" (`state.test.ts`), "hides later cast members again when seeking backward" (`employee.test.ts`), "seeking backward removes later totals" (`transaction.test.ts`).

### Property 3: Evidence cites the file's own record numbers
*For any* CSV, record N is the file's logical record N with the header as record 1, whatever blank rows, quoted line breaks, or timeline order the file has. *For any* workbook, evidence names the worksheet and its actual row.

**Validates: Requirements 2.5, 7.3**

Checked by: "skips blank rows without shifting other record numbers" (`csv.test.ts`), "orders by date but cites rows in the uploaded file after reordering" (`transaction.test.ts`), "keeps worksheet row numbers when the table does not start at A1" (`xlsx.test.ts`).

### Property 4: Missing is never zero
*For any* blank weight or amount, the value is reported as missing or "not recorded" and never counted as 0. No comparison is made with it, and a change from a zero baseline has no percentage.

**Validates: Requirements 4.9, 9.5, 9.7, 15.4**

Checked by: "keeps blank distinct from zero" (`validate.test.ts`), "reports a change from a zero baseline without dividing by zero" and "makes no comparison with a missing weight or a missing period" (`relationship.test.ts`), "counts missing weights instead of treating them as 0" (`overview.test.ts`).

### Property 5: Different units are never added together
*For any* set of transfers or observations, a total or a comparison combines only values in the same unit. Mixed units are shown per unit.

**Validates: Requirements 10.4, 15.3**

Checked by: "keeps different units apart and never adds them together" (`transaction.test.ts`), "names each unit, largest group first, links each group, and never adds units together" (`overview.test.ts`).

### Property 6: Undirected links are symmetric, and undated data has no timeline
*For any* undirected mapping, A–B and B–A resolve to one link carrying both records. *For any* table with no time or period column, the model has no moments, so there is no playback, transfer animation, or growth claim.

**Validates: Requirements 9.1, 9.8**

Checked by: "A–B and B–A resolve to one link that carries both records" (`relationship.test.ts`), "reads Partner A / Partner B as an undirected, undated relationship" (`profile.test.ts`), and the partnerships journey in `relationship.spec.ts`.

### Property 7: Recorded text is shown as written
*For any* action, name, or cell value, captions and evidence show the text as written (names trimmed), rendered as text and never as HTML, with no inferred meaning such as a promotion or a departure.

**Validates: Requirements 7.3, 8.2, 8.3**

Checked by: "shows an unfamiliar action verbatim" (`employee.test.ts`), "keeps identifier text such as 0017 as written" (`xlsx.test.ts`).

### Property 8: Names are never merged by guess
*For any* two names that differ only by letter case, both stay separate entities, and a review flag lists every record that names either spelling.

**Validates: Requirements 4.11**

Checked by: `reviews.test.ts`, and the "Worth checking" case in `overview.test.ts`.

## Error Handling

| State | Shown |
|---|---|
| Loading a file | Progress text with the filename. Controls stay responsive. |
| Over limit | "This file is 7.2 MB. DataTheater currently opens files up to 5 MB (product default)." |
| Unresolved | "We couldn't tell which columns play which roles. Assign them below." Mapping stays open. |
| Unsupported | The three supported structures in one line each, plus sample downloads. |
| Blocking issues | IssueList: one entry per kind of issue in each column, with its record count, the first 3 records and values, and the fix, plus the total count. |
| Choices a file needs | Two-digit years, negative amounts, and records with blanks each show their control on the mapping screen when the file needs it, and the control stays while it is set. |

- A file the reader cannot open (an older `.xls`, a binary file, a workbook with no worksheets) shows the reader's message with the drop zone again. A theater that was already open stays available (R11.4).
- A sample or larger sample that fails to load shows its name and a link back to Home.
- Validation never discards the user's work: the file and mapping are kept while issues are fixed (R4.5).

## Testing Strategy

- **Engine (Vitest)**: one test file per fixture asserting every R12 criterion through `frame`, `totals`, `history`, `insights`, and evidence refs. Plus tests for CSV edge cases (quotes, BOM, blank rows, duplicate/blank headers), date rules, number rules, role conflicts, profiling of opaque/renamed headers, determinism (build twice and deep-equal), row reordering, seek idempotence (frames at k are identical whether reached by stepping or seeking), duplicate transactions, self-transfers, zero baseline, missing weight, mixed units, and the XLSX two-sheet fixture.
- **E2E (Playwright)**: play each sample and open evidence; upload the Dana edit under two filenames; complete a keyboard-only journey; repeat at 375 px width; run the privacy sentinel check.
- **Kiro hook**: after `npm test` works, add a PostFileSave hook on `lib/datatheater/(adapters|insights|playback)/` that runs the engine tests.

## Fixture Walk-throughs

**A. Employee activity** (mapping: time=Date, actor=Employee, action=Activity, subject=Department)
- Moments: 0 = Jan 1, 2026 (r1), 1 = Jan 2 (r2), 2 = Jan 5 (r3).
- Participants: `p:Alice` (firstMoment 0), `p:Bob` (1). Contexts: `c:Sales` (0), `c:Finance` (1), `c:Research` (2).
- Frame 0: active Alice, Sales. Caption "Alice · Joined · Sales". Frame 2: active Alice, Research. The event's record is r3, whose ref is CSV record 4.
- `history(Alice, 1)` = [r1]. `history(Alice, 2)` = [r1, r3].

**B. Trade connections** (relationship, source=Exporter, target=Importer, period=Year, weight=Crates, directed, unit "Crates" from header)
- Moments: 0 = 2024, 1 = 2025. Link `p:Bangladesh→p:Germany` has observations (r1, m0, 100) and (r2, m1, 230). Link `p:Bangladesh→p:Japan` has (r3, m1, 80).
- Frame 0 draws the Germany link only, and Japan is not visible. Frame 1 draws both links with 230 and 80. Insights at m1: first_recorded_link (Japan) and weight_change (Germany): values {earlier: 100, later: 230, delta: 130, pct: 130}, recordIds [r1, r2] → CSV records 2 and 3.

**B2. Partnerships** (relationship, source=Partner A, target=Partner B, undirected, no period)
- `moments = []`. Rows `A,B` and `B,A` resolve to one link whose observations cite both records. The stage shows no controls and no arrows.

**C. Supplies ledger** (transaction)
- Moments: Jan 1 (r1 Alice→Bob 100), Jan 2 (r2 Bob→Charlie 60), Jan 3 (r3 Charlie→Alice 20).
- `totals(Bob, 1)` = { received 100 [r1], sent 60 [r2] }. The second transfer is r2 → CSV record 3.
- **Dana edit** (record 3 → `2026-01-02,Bob,Dana,90`): r2 becomes Bob→Dana 90. `p:Dana` firstMoment 1. `totals(Bob, 1).sent` = 90. `p:Charlie` firstMoment 2 (first named by r3). Nothing is keyed by filename, so old and new names give the same result.

## Decisions and Trade-offs

- **SVG over PixiJS**: accessible, inspectable, and fast enough for at most 24 drawn entities. Revisit only with profiling data.
- **No Web Worker initially**: 5,000 rows parse in well under a second on desktop. Add a worker if mobile profiling shows the UI blocking.
- **Case-sensitive identity with review flags**: avoids merging distinct entities, at the cost of asking the user to fix true duplicates in their file.
- **Uniform time precision per column**: simpler and honest. A column mixing years and days is rejected rather than guessed.
- **Consecutive-moment comparison only**: avoids picking arbitrary period pairs. More comparisons can be added as optional rules later.
