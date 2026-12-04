# Requirements Document

## Introduction

DataTheater turns a spreadsheet into an explorable 2D theater. The file supplies the cast, connections, event order, quantities, and narration; the app supplies one reusable stage. It is for someone who can read a spreadsheet but finds it hard to picture the people, connections, and changes across hundreds of rows.

These requirements describe what a user can see or do. Requirement 12 defines the fixture files and their exact expected outcomes. Elsewhere in the spec, R4.3 means Requirement 4, acceptance criterion 3, and R12.C.3 means criterion 3 of fixture C in Requirement 12.

## Glossary

- **Structure**: one of the three kinds of table DataTheater reads: events, relationships, or transactions.
- **Role**: what a column means within a structure, such as Time, Actor, Sender, or Weight.
- **Mapping**: the chosen structure, the column for each role, and, where relevant, direction, unit, and date order.
- **Profiler**: the part of the engine that suggests a mapping from header words, value kinds, and which columns appear together.
- **Record N**: a CSV logical record, counting the header line as record 1. For Excel, the worksheet name and its actual row number.
- **Theater**: the screen where a mapped file plays: the stage, caption, playback controls, and side panel.
- **Moment**: all records that share one time value. The playback cursor points at one moment.
- **Frame**: what the stage shows at one moment.
- **Evidence**: the original rows behind a caption, total, or insight, with every column as written.
- **Insight**: a calculated statement about the records, such as a link first recorded in a period or a change between two periods.
- **Small sample**: a bundled fictional file with a preset mapping. It plays at once.
- **Larger sample**: a bundled fictional file with no mapping. It opens on the mapping screen, like an upload.
- **Review flag**: a non-blocking issue, such as a case variant or identical rows, listed under "Worth checking".

## Requirements

### Requirement 1: Home

**User Story:** As a first-time visitor, I want to start a sample or my own file immediately, so I can understand the product without instructions.

#### Acceptance Criteria

1. The home page shows one sentence explaining the product, a "Play a sample" action, and an "Upload a spreadsheet" action. Both are visible without scrolling on a 375 px wide screen.
2. The home page lists the three supported structures (events, relationships, transactions), each with its required and optional columns, and says that other kinds of table are not supported yet. Every bundled file appears under exactly one structure, with its record, name, and date counts as the engine reads them, its column headers as written, and a Download action.
3. Each structure has a small sample (Employee activity; Trade connections and Partnerships; Supplies ledger). Given a small sample, when the user selects Play, then the theater opens in one step using the sample's preconfirmed mapping and title.
4. A downloaded sample is byte-identical to the file the app plays.
5. Each structure also has a larger, messier file with no mapping (`company-activity.csv`, `global-trade.csv`, `marketplace-ledger.csv`). Given one, when the user selects Map and play, then it opens on the mapping screen with the profiler's suggestion, exactly like an upload. Home lists it first under the structure that suggestion names, above the small samples.
6. Every visit from a link starts from that link: "Upload a spreadsheet" shows the upload screen and a sample opens on its first moment, even if another file was open earlier in the tab. Browser back and forward return to the theater the user left.

### Requirement 2: Import

**User Story:** As a user with my own spreadsheet, I want to load it without an account, knowing it stays on my device.

#### Acceptance Criteria

1. The importer accepts `.csv` and `.xlsx` files by drag-and-drop or a keyboard-accessible file picker. Given a CSV that is not valid UTF-8, then it is read as Windows-1252 and a review flag says so, with how to re-save it as CSV UTF-8.
2. The importer states that data stays in this browser tab and is cleared on reload.
3. Given an `.xlsx` with several worksheets, when it loads, then the user sees each worksheet name with a small preview and chooses one. Only one worksheet is processed at a time.
4. Given title rows above the table, when the user picks a different header row in the preview, then column names and record numbering update accordingly.
5. CSV parsing handles quoted commas, quoted line breaks, a UTF-8 BOM, and trailing empty rows. Entirely empty rows are skipped without shifting the record numbers of other rows.
6. Columns with blank or duplicate header labels remain distinct and are shown by position (e.g., "Column 3 (blank)", "Amount (column 4)").
7. Files over 5 MB or selected tables over 5,000 data records show a clear message naming the limit. These limits are labeled as product defaults.
8. Given any upload, when the network panel is inspected, then no request contains file contents.

### Requirement 3: Understand and map

**User Story:** As a user with unfamiliar column names, I want the app to suggest what each column means and let me correct it.

#### Acceptance Criteria

1. The mapping screen shows the suggested dataset type, actual headers, several sample values per column, and the role assigned to each column. The preview stays visible while mapping.
2. Each suggestion has a plain-language reason, e.g., "Sender and Receiver look like the two sides of a transfer."
3. Statuses are "Suggested," "Choose a role," and "Ready." No confidence percentages are shown.
4. The user can change the dataset type, assign any column to any role, swap the two endpoints, leave columns unmapped, set relationship direction (directed/undirected), and enter or edit a unit.
5. Given headers `X1,X2` with name-like values, when the user assigns them as source and target, then a relationship theater can be generated.
6. Given a table that fits more than one type (e.g., Year, Exporter, Importer, Crates), then both alternatives are shown with a one-sentence description of how the stage will behave, and the user chooses.
7. Given a header that names a quantity (e.g., "Crates") mapped as weight or amount, then the unit field is pre-filled with that name and labeled "from header," and the user can edit or clear it. Given values written with a currency symbol, then the mapping screen says each value keeps its own symbol.
8. Given two roles assigned to the same column, then the conflict is shown on both roles and generation is blocked.
9. Unmapped columns remain visible in evidence.
10. In a transaction, payment words read as money moving to the supplier: buyer, customer, or purchaser suggest the sender, and supplier, vendor, seller, or merchant suggest the receiver. A header that directly names one role is never taken for another role through a related word. Required roles weigh twice as much as optional ones when readings are ranked.
11. A role is suggested only from a header that names it, or from values when exactly one column could hold it; it is never a guess between several columns. A column that is blank in more than 10% of records (and more than one) is not suggested for a required role, and the reasons say so. A reading may leave one required role open, marked "Choose a role" with the columns that could fit; with more open, no reading is suggested and the table is unresolved. Each assigned role shows what its column holds: how many different values, a few examples, and how many records leave it blank.

### Requirement 4: Validate

**User Story:** As a user whose file has a problem, I want to know exactly what to fix without losing my work.

#### Acceptance Criteria

1. Validation runs on every data record of the selected table, not just the preview.
2. Given every required value is usable, then "Open theater" is enabled.
3. Given a blank required value or an invalid value, then generation is blocked and each issue names the column, the record (or worksheet and row), the value found, and an example correction.
4. Issues of one kind in one column are shown as one entry: the column, how many records, the first three records with their values, and the fix. Every kind is listed, with the total issue count.
5. The current file and mapping are preserved while the user edits the mapping.
6. Given no roles are mapped, then the message says the structure is unresolved and points to mapping.
7. Given a table that cannot fit any supported type (e.g., one name column), then the message explains the three supported structures and offers sample downloads.
8. Dates: ISO dates (`2026-01-05`), year-only values (`2024`), and typed Excel dates are accepted. Given day/month-ambiguous values (e.g., `03/04/2026`), then the user is asked to choose DD/MM or MM/DD, or to supply ISO dates. Given two-digit years (e.g., `04/03/24`), then the user is asked to choose a century (2000s or 1900s); it is never guessed. A year is never promoted to a specific day. Dates are never shifted by the local time zone.
9. Numbers: only finite numbers are accepted, with an optional currency symbol before or after them (`£60,519.22`). The symbol is kept as written and becomes that row's unit. A blank amount is reported as missing, never treated as zero. Given a negative transfer amount, then it is blocking unless the user ticks "Show negative amounts as transfers in the other direction"; then it is shown as the positive amount moving the other way, its caption says so, and a review flag lists every such record.
10. Given duplicate-looking rows, then they are flagged for review, and both remain in the model with their own evidence.
11. Given names that differ only by case or surrounding whitespace, then whitespace is trimmed for identity, and case variants are flagged for review but are not merged.
12. Given an Excel formula cell, then its stored result is used and evidence shows it came from a formula. Given a required formula cell with no stored result, then the issue names the cell and asks for a values-only export.
13. Given records with a blank required value, then they block generation unless the user ticks "Leave out records with a blank required value"; then they are left out of the theater and a review flag lists every one. If every record would be left out, generation stays blocked.

### Requirement 5: Theater: opening and layout

**User Story:** As a player, I want a readable scene the moment the theater opens.

#### Acceptance Criteria

1. Dated data opens paused on the first moment, with a visible Play action and the first scene drawn.
2. Undated relationship data opens as a network with selection active and no playback controls.
3. A labeled figure is an entity, a line is a relationship, a moving token is a recorded transfer, and a highlight marks the active entity in an event.
4. Desktop: the stage takes most of the width, playback controls and caption sit directly below it, and a side panel holds the cast list, facts, and evidence.
5. Mobile: stage, caption, and controls are stacked. Details open in an accessible sheet without losing the current moment. Long labels have a full-text view. No control depends on hover.
6. The same file and mapping produce the same positions on every load. With up to 24 names, entity positions do not change between moments. Larger casts are arranged per moment so the scene stays readable, and the same moment and selection always give the same arrangement.
7. Each entity's visual style is chosen deterministically from its ID.

### Requirement 6: Time and playback

**User Story:** As a player, I want to control time and trust that each frame shows exactly what happened by then.

#### Acceptance Criteria

1. Controls: play/pause, previous moment, next moment, replay, and direct seeking on a timeline labeled with real dates or periods.
2. Playback stops on the last moment.
3. Given the cursor is moved backward, then cast visibility, highlights, histories, and totals match that earlier moment exactly.
4. Given playback from first to last moment, then the final state equals the state reached by seeking directly to the last moment.
5. Several records with the same time form one moment and are labeled with how many records share that time. The count is of records, not lines, since one connection can carry several. Transfers drawn within it animate in input order, one step apart, and playback holds the moment until the last drawn parcel arrives.
6. A scope label beside the stage says what the frame shows, e.g., "Observations in 2025" or "Totals through Jan 2, 2026."
7. Given reduced motion is set (OS setting or in-app toggle), then the same facts appear with static highlights and no movement.

### Requirement 7: Inspect and evidence

**User Story:** As a player, I want to see where anything on stage came from in one interaction.

#### Acceptance Criteria

1. Selecting a character opens its summary: role, first recorded appearance (with record), and history or totals through the current moment.
2. Selecting a connection, event, transfer, or insight opens its supporting records.
3. Evidence shows the original headers and raw values, including unmapped columns, as text, with the file name, worksheet (if any), and record or row number.
4. A total shows its scope, each contributing record, and the arithmetic. A comparison shows both sides and the arithmetic.
5. Long evidence lists are paged; every contributing record is reachable.
6. Opening evidence pauses playback. Closing it returns to the same moment, selection, and stage position.
7. Opening an inspector never switches a period or through-date figure to an all-time figure.
8. Selecting a row in the cast list focuses that character on stage. The cast list is searchable and includes every entity, even ones not drawn.

### Requirement 8: Event theater (Employee activity)

**User Story:** As a player with an activity log, I want each record shown as the person, action, and context it names, so I can follow who did what without the app guessing what it means.

#### Acceptance Criteria

1. Actors are characters. Subject/context values (e.g., departments) are labeled areas, distinct from characters even if a name matches.
2. At each moment, the actor and the subject are highlighted, and the caption is "Actor · Action · Subject" using the exact action text (or "Actor · Action" with no subject).
3. Given an unfamiliar action such as "Shadowed," then it is shown verbatim with a generic highlight. No promotion, departure, or employer change is inferred.
4. A context area is highlighted only at moments where a record names it. The stage does not show actors as residing in an area.
5. An actor's history lists only activities at or before the current moment.

### Requirement 9: Relationship theater (Trade connections, partnerships)

**User Story:** As a player with a table of connections, I want to see who is connected to whom in each period and how a connection's value changed, so I can read the network without invented totals.

#### Acceptance Criteria

1. Given direction is set to directed, then lines have arrows from source to target. Given undirected, then no arrows are drawn, and A–B and B–A are one link carrying both records.
2. Given a period column, then each moment shows only that period's observations with their recorded weight and unit. A pair with no observation in a period is not drawn in that period.
3. A link first appearing in the file is labeled "first recorded here."
4. A year's recorded weight is never displayed as a sum across years.
5. Given the same pair has exactly one weight in each of two compared periods, then a change insight shows earlier value, later value, absolute difference, and percentage (only if the earlier value is nonzero), with both records.
6. Given several weights for the same pair and period, then the observations are listed and no percentage is shown.
7. Given a missing weight, then it is shown as "not recorded" and no comparison is made with it.
8. Given no period column, then no playback, transfer animation, or growth claim appears.

### Requirement 10: Transaction theater (Supplies ledger)

**User Story:** As a player with a ledger, I want to watch each transfer move from sender to receiver and see totals through the current date, so I can follow the flow without the app assuming a balance.

#### Acceptance Criteria

1. Each moment animates a token from sender to receiver, labeled with the recorded amount and unit if supplied. Without a unit, amounts have neutral labels.
2. Selecting a participant shows "Received" and "Sent" totals through the current moment, each with its contributing records. No balance is shown or implied.
3. A self-transfer contributes once to Received and once to Sent.
4. Given mixed units, then totals are shown per unit. Given units that cannot be separated reliably, then the combined total is suppressed with an explanation.
5. Swapping sender and receiver in the mapping reverses every token's direction and the Sent/Received totals.

### Requirement 11: Change data

**User Story:** As a user, I want to edit my spreadsheet or switch files and trust that the theater reflects only the new data.

#### Acceptance Criteria

1. From the theater, the user can revise the current mapping or open a different file.
2. A new theater replaces the current one only after validation succeeds.
3. Given a successful switch, then the previous cast, selection, inspector, play timer, and calculations are cleared.
4. Given a failed new upload, then the previous theater remains available.
5. Given a newer upload starts while an older one is processing, then the older result is discarded.
6. The filename and sample identity never affect the generated theater.

### Requirement 12: Fixtures and their required outcomes

**User Story:** As a reviewer, I want each small sample to have exact expected outcomes, so tests can prove that the stage reports the file correctly.

#### Acceptance Criteria

**A. `employee-activity.csv`**
```csv
Date,Employee,Activity,Department
2026-01-01,Alice,Joined,Sales
2026-01-02,Bob,Joined,Finance
2026-01-05,Alice,Transferred,Research
```
1. Given the sample at Jan 1, then Alice and Sales are highlighted and the caption is "Alice · Joined · Sales."
2. Given Jan 5, then Alice and Research are highlighted, and selecting the event opens record 4.
3. Given Jan 2, when Alice is selected, then her history shows only the Jan 1 activity.
4. Given Jan 5, when Alice is selected, then her history shows Jan 1 and Jan 5.

**B. `trade-connections.csv`**
```csv
Year,Exporter,Importer,Crates
2024,Bangladesh,Germany,100
2025,Bangladesh,Germany,230
2025,Bangladesh,Japan,80
```
1. Given 2024, then Bangladesh → Germany shows 100 crates and Japan is not shown.
2. Given 2025, then Bangladesh → Germany shows 230 crates and Bangladesh → Japan shows 80 crates, labeled "first recorded here."
3. An insight shows a rise of 130 crates (+130%), opens records 2 and 3, and shows 230 − 100 = 130 and 130 ÷ 100 = 130%.

**B2. `partnerships.csv`** (headers `Partner A,Partner B`, no dates)
1. Given an undirected mapping, then the network opens with no playback, arrows, transfer animations, or growth claims.
2. Given rows A,B and B,A, then one link exists with both records.

**C. `supplies-ledger.csv`**
```csv
Date,Sender,Receiver,Amount
2026-01-01,Alice,Bob,100
2026-01-02,Bob,Charlie,60
2026-01-03,Charlie,Alice,20
```
1. Given Jan 2, when Bob is selected, then Received 100 (record 2) and Sent 60 (record 3) are shown, labeled as totals through Jan 2 recorded in this file. No opening balance is shown.
2. Selecting the second transfer opens record 3.
3. **Dana edit:** Given record 3 is changed to `2026-01-02,Bob,Dana,90` and uploaded under a new or the original filename, then Dana is in the cast from Jan 2, the Jan 2 token ends at Dana labeled 90, Bob shows Sent 90, record 3's evidence shows the revised values, and Charlie appears on Jan 3.

### Requirement 13: Accessibility

**User Story:** As a keyboard or screen reader user, I want to reach every fact on stage without a pointer, so I can explore the file like anyone else.

#### Acceptance Criteria

1. Using only a keyboard, a user can play, pause, seek, choose a character, open evidence, and return to the same place.
2. Focus is always visible.
3. A text event list equivalent to the stage is available, with explicit direction words ("Alice sent 100 to Bob").
4. Stage entities and links are reachable through the cast list and event list, so nothing depends on pointer precision.

### Requirement 14: Privacy and delivery

**User Story:** As a user or reviewer, I want file contents to stay in the browser and the public build to match the public repository, so I can trust and check what the app does.

#### Acceptance Criteria

1. No analytics, error reports, or logs include row values.
2. A clean checkout installs, tests, and builds with documented commands.
3. The deployed site works in a private window with no credentials and plays all samples.
4. The public repository tracks `.kiro/` at its root, includes an open-source license, a README with supported structures, limits, commands, and the app URL, and the fictional fixtures.

### Requirement 15: Understand the file at a glance

**User Story:** As a player who opens a file without a question in mind, I want a short written description of it and a key to the stage, so I know what I am looking at before I press Play.

#### Acceptance Criteria

1. When a theater opens, the side panel shows an Overview: a few sentences about the whole file. They state counts the records show (records, names, dates or years, units, the most frequent values, the busiest date), never a judgment. Each sentence opens the records it was counted from in one interaction, and a sentence about one date can move the stage there.
2. A "most" sentence names at most three tied leaders. It is left out when the top count is 1, when everyone ties, or when more than three tie.
3. Transfers in different units are named per unit, each with its own records, and never added together. A file with no unit says amounts are plain numbers. A single unit says whether it came from a column, the header, or the mapping.
4. Missing weights are counted and described as "not recorded", never as 0. An undated network says it is shown all at once.
5. Review flags (case variants, identical rows, formula results) appear under "Worth checking" with the records they concern: the first five, with the rest counted.
6. A legend under the stage names each kind of mark in the file's own column names, e.g. "A connection from “Exporter” to “Importer”" or "Thicker: a larger “Containers” value". Arrows, thickness, and spotlights are listed only when the stage draws them.
7. Given a period with more than four insights, then the caption shows a digest instead of the full list: how many connections rose, fell, or stayed the same; the largest rise and fall, with their calculations; and how many connections are first recorded here or have several values. Each line opens its records. "Show all" lists every insight in the side panel, largest changes first, and each opens its calculation with Back to the list.

## Out of scope for this release

Measurements-over-time adapter, multiple stage settings, AI-assisted interpretation, accounts, saved sessions, cloud storage, negative/refund transaction semantics, fuzzy entity merging.
