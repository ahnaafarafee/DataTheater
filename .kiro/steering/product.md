# DataTheater: product steering

DataTheater turns a spreadsheet into an explorable 2D theater. The file supplies the cast, connections, event order, quantities, and narration. The app supplies one reusable stage.

## Who it is for
Someone who can read a spreadsheet but struggles to picture the people, connections, and changes across hundreds of rows. They may open the app without a question in mind.

## What "playable" means
The user can control time, follow a character, explore a connection, and inspect the evidence. There is no quiz, detective plot, fixed answer, or win condition. Do not add one.

## Supported structures (first release)
| Type | Required roles | Optional |
|---|---|---|
| Relationship | source, target | period, weight, unit, direction |
| Event | time, actor, action | subject/context, description |
| Transaction | time, sender, receiver, amount | unit |

The fourth adapter (measurements over time) is deferred. The shared model must allow it without changes to the renderer.

## Non-negotiable product rules
- **Facts come from rows.** Every caption, total, connection, and insight is reproducible from specific source records, and the inspector can show those records in one interaction.
- **Never infer meaning a field does not state.** Show unfamiliar actions verbatim ("Alice · Shadowed · Research"). Do not infer promotions, departures, balances, currencies, or real-world start dates. Say "first recorded here."
- **Recognize structure, not subject or filename.** Samples and uploads run through identical parsing, validation, calculation, and rendering code. The filename never affects the result.
- **Missing is not zero.** A year's recorded value is not a sum across years. Never divide by a zero baseline.
- **Data stays in the tab.** No network request contains file contents. No analytics, error reports, or logs capture row values.
- **No invented chronology.** Undated data gets no play controls, arrows (unless direction is established), transfer animations, or growth claims.

## Decided interpretations
- Characters and context areas appear from their first recorded moment. Seeking backward hides them again.
- Event context (e.g., a department) is highlighted only at the moment of the event. The stage does not claim "currently in" anything.
- A dated relationship frame shows only that period's observations. Pairs with no observation in the period are not drawn.
- A unit may be pre-filled from a header (e.g., "Crates") and is shown as editable, labeled as coming from the header.
- Several records at the same time form one moment. Transfers within it animate in input order and are labeled as sharing a time.
- Date-only values are whole days. "Through Jan 2" includes every Jan 2 record.
- CSV evidence uses logical record numbers with the first line counted as record 1. Excel evidence uses the worksheet name and actual worksheet row number.

## Cut order if time runs short
1. Visual effects  2. Optional insight rules  3. Everything else.
Never cut: a dataset type, manual mapping, or original-row inspection.

## Deadline
Kiroween submission closes December 5, 2026, 4:00 a.m. Bangladesh time (December 4, 2:00 p.m. Pacific). Deploy the first playable slice early.
