# Implementation Plan: DataTheater

## Overview

The work was built in milestones. Each milestone is a numbered task below, ends with a visible result, and lists the tests that prove it; its steps are the sub-tasks. A reference such as _R4.3_ points to Requirement 4, acceptance criterion 3, in `requirements.md`. A design reference names a section of `design.md`.

## Tasks

- [ ] 1. First playable slice (employee sample)
  - **Visible result:** Play the employee sample, pause on the Jan 5 transfer to Research, select Alice, and open CSV record 4. The cast and caption come from the file.
  - [x] 1.1 Scaffold Next.js 16 (App Router, TypeScript strict, ESLint), Vitest, and Playwright. Add `npm test`, `npm run test:e2e`, `npm run build`, `npm run lint`. Add MIT `LICENSE` and a README stub. Initialize git and confirm `.kiro/` is tracked. _R14.2, R14.4_
  - [x] 1.2 Add the fixtures to `public/samples/` (employee, trade, partnerships, supplies) exactly as in R12. _R12_
  - [x] 1.3 `import/csv.ts` + `import/table.ts`: PapaParse → `RawGrid` → `RawTable`, with logical record refs, BOM stripping, blank-row skipping, and column display names. _R2.5, R2.6_
    - Tests: quoted comma, quoted newline, BOM, trailing blank rows, blank and duplicate headers, and stable record numbers.
  - [x] 1.4 `model/` types, ids, format, and `validate/dates.ts` (ISO day, year). _Design: Validation, Data Models_
  - [x] 1.5 `adapters/event.ts`, moments, and entities/contexts. _R8.1–R8.2_
  - [x] 1.6 `playback/frame.ts` and `history.ts`. _R6.3, R8.4–R8.5_
    - Tests: fixture A, R12.A.1–4.
  - [x] 1.7 `layout/` (ellipse plus context row, deterministic style). Stage SVG with figures, context areas, highlight, caption, and scope label. _R5.3, R5.6–R5.7, R6.6_
  - [x] 1.8 Playback controls (play/pause, prev/next, replay, timeline seek) driven by a single reducer cursor, with timer cleanup. _R6.1–R6.4_
  - [x] 1.9 Inspector: character summary and record evidence (raw headers and values as text, plus source ref). Opening it pauses playback, and closing restores the place. _R7.1–R7.3, R7.6_
  - [x] 1.10 Home page with the employee sample's Play and Download actions. Studio route opens it with the preset mapping. _R1.1–R1.4_
  - [ ] 1.11 Deploy to Vercel (needs the owner's Vercel account). _R14.3_
    - E2E: home → play employee → seek to Jan 5 → open the event → see "Record 4".

- [x] 2. Real upload and mapping
  - **Visible result:** An employee file with renamed headers (e.g., `When,Staffer,What,Team`) works after mapping. A bad date names its record. The bundled sample and an uploaded copy produce identical facts.
  - [x] 2.1 DropZone with a keyboard file picker, the privacy notice, and size/record limits. _R2.1, R2.2, R2.7_
  - [x] 2.2 `import/xlsx.ts` with a dynamically imported SheetJS (from the cdn.sheetjs.com tarball): worksheet list and preview, typed dates via `SSF`, formula provenance, and real row numbers. Add the `two-sheets.xlsx` fixture. _R2.3, R4.12_
    - Tests: two sheets give different tables and refs; an Excel date has no time-zone shift; a formula without a result produces a blocking issue.
  - [x] 2.3 HeaderRowPicker. _R2.4_
  - [x] 2.4 `profile/`: aliases, value kinds, candidates with reasons, and unresolved/unsupported results. _R3.1–R3.3, R3.6–R3.7, R4.6–R4.7_
    - Tests: renamed employee headers; `X1,X2`; Year/Exporter/Importer/Crates yields two candidates; a one-column file is unsupported; `0017` is a label.
  - [x] 2.5 MappingPanel: type switch, role selects, endpoint swap, directed toggle, unit field, conflict display, and the preview kept visible. _R3.4–R3.5, R3.8–R3.9_
  - [x] 2.6 `validate/`: required blanks, dates (precision, slashed order, impossible dates), numbers, names (case variants), duplicates, and a bounded IssueList. _R4.1–R4.11_
    - Tests: each rule, including the 20-issue limit with the total count.
  - [x] 2.7 Studio reducer: pending vs. active theater, upload tokens, a reset on open, and keeping the previous theater on failure. _R11.1–R11.5_
    - Tests (reducer): a stale token is ignored; a failed upload keeps the theater; open resets view state.
    - E2E: upload the renamed-header file → map → open → same captions as the sample.

- [x] 3. Relationships
  - **Visible result:** The trade sample shows 100 then 230 and 80, and a +130 (130%) insight citing records 2 and 3. The partnership file opens as a static, undirected network.
  - [x] 3.1 `adapters/relationship.ts`: directed and undirected link ids, observations, and optional periods. _R9.1–R9.2, R9.4, R9.7–R9.8_
  - [x] 3.2 `insights/rules.ts`: `first_recorded_link` and `weight_change` (zero baseline, several observations, missing weight, unit mismatch). _R9.3, R9.5–R9.6_
    - Tests: fixture B and B2 criteria; zero baseline; duplicate observations in one period; missing weight.
  - [x] 3.3 Stage links (arrows only when directed, weight labels) and the undated mode without controls. _R5.2, R9.1, R9.8_
  - [x] 3.4 Insight evidence view with both sides and the arithmetic. _R7.4_
  - [x] 3.5 Trade and partnership samples on Home.

- [x] 4. Transactions
  - **Visible result:** Bob on Jan 2 shows Received 100 and Sent 60. Uploading the Dana edit shows Dana receiving 90.
  - [x] 4.1 `adapters/transaction.ts` (rejecting negative amounts in validation). _R10.1, R4.9_
  - [x] 4.2 `playback/totals.ts`: per-unit Received/Sent through the cursor, self-transfers, and mixed-unit suppression. _R10.2–R10.4_
    - Tests: fixture C, the Dana edit, a self-transfer, duplicate transfers counted once each, and row reordering.
  - [x] 4.3 TransferToken animation in input order within a moment, plus reduced-motion static mode. _R6.5, R6.7, R10.1_
  - [x] 4.4 Totals inspector with contributing records and arithmetic, paged. _R7.4–R7.5_
  - [x] 4.5 Supplies sample on Home.
    - E2E: upload the Dana edit as `supplies-ledger.csv` and as `dana.csv`; both show Dana, 90, and record 3's revised values. _R12.C.3, R11.6_

- [x] 5. Complete the studio
  - **Visible result:** A new visitor can open any sample, inspect its evidence, and upload a replacement without a walkthrough, on desktop or phone, with mouse or keyboard.
  - [x] 5.1 Searchable CastList (focuses a character on selection) and a text EventList with direction words. _R7.8, R13.3–R13.4_
  - [x] 5.2 Large-cast focus mode with "Showing N of M". _Design: Layout_
  - [x] 5.3 Mobile layout and an accessible details sheet. _R5.4–R5.5_
  - [x] 5.4 Keyboard journey, visible focus, and focus return after closing the inspector. _R13.1–R13.2_
  - [x] 5.5 Loading, empty, error, unresolved, and unsupported states. _Design: Error Handling_
  - [x] 5.6 Add a Kiro PostFileSave hook that runs engine tests when adapter, insight, or playback files change.
    - E2E: keyboard-only journey; 375 px journey; privacy sentinel check. _R2.8, R14.1_

- [ ] 6. Test and submit
  - **Visible result:** The public deployment, public repository, and video demonstrate the same working build.
  - [x] 6.1 Run the release acceptance list (plan §12) and record the results in the README.
  - [x] 6.2 Clean-checkout install/test/build (done Dec 2; `.kiro/` is tracked and not ignored).
  - [x] 6.2b Confirm `.kiro/` appears on GitHub after the first push (verified Dec 2: hooks, specs, steering).
  - [x] 6.3 README: supported structures, limits, commands, URL, and how Kiro was used (including real bugs tests caught).
  - [ ] 6.4 Devpost write-up (Frankenstein category) and a demo video under 3 minutes. Draft and script are in `docs/devpost.md`; recording, deployment links, and submission remain.

- [x] 7. Explain the file
  - **Visible result:** Opening the 1,091-row trade file shows a written overview ("1,091 records describe 132 connections between 32 names, in 12 years from 2014 to 2025"), a legend under the stage, and a 2025 caption that reads as a short digest instead of 97 stacked insights. Every sentence opens its records. _R15_
  - [x] 7.1 `insights/overview.ts`: per-type facts with their records, tie rules, unit provenance, missing weights, and review flags with `Issue.recordIds`. Overview tab, selected whenever a theater opens. _R15.1–R15.5_
    - Tests: every bundled sample, mixed units, ties, missing weights, blank subjects, year spans, review records, determinism.
  - [x] 7.2 `playback/legend.ts` and the Legend under the stage, using the mapping's headers. _R15.6_
  - [x] 7.3 `insights/digest.ts`: the caption digest above 4 insights, the ranked `insights` inspector, and Back from an insight to the list. _R15.7_
  - [x] 7.4 Fixes: the shared-time label counts records, not lines; parcels start and playback holds by drawn parcels only. _R6.5_
    - E2E: overview opens its records and moves to the busiest date; a busy period shows the digest, the full list, and Back.

- [x] 8. Home by structure
  - **Visible result:** Home names the three structures DataTheater reads, with each one's required and optional columns, says other tables aren't supported yet, and lists every bundled file under one of them. The three larger files carry no mapping and open on the mapping screen like an upload. _R1.2–R1.5_
  - [x] 8.1 Move the generated larger files to `public/samples/` and list them in `samples.ts` with no mapping. `/studio?file=<id>` fetches the bytes as a `File` and hands it to the upload path.
  - [x] 8.2 Home reads every file at build time through the reader, profiler, and engine (cached for the life of a deploy), groups it by its preset mapping or the profiler's suggestion, and shows counts, headers, Play or Map and play, and Download.
    - Checked Dec 4: the 26 journeys pass on desktop and phone. A one-off Playwright run (not kept) opened each larger file from Home, saw its suggested structure, opened the theater, matched its overview sentence, and compared the downloaded bytes.
  - [x] 8.3 A link into the studio starts from its URL, even after an earlier upload or sample: the workspace is keyed by `useRouter().bfcacheId`. Browser back and forward still return to the theater the user left. _R1.6_
    - Checked Dec 4: a one-off Playwright run (not kept) failed before the fix (Upload a spreadsheet showed the old theater; a replayed sample stayed on Jan 5) and passed after it, on desktop and phone.
  - [x] 8.4 Spec files follow Kiro's format: requirements (Introduction, Glossary, `### Requirement N:` with User Story and Acceptance Criteria), design (Overview, Architecture, Components and Interfaces, Data Models, Correctness Properties, Error Handling, Testing Strategy), and this plan. Requirement numbering is unchanged, so R-references still hold.
  - [x] 8.5 Real CSVs from the web open. The March 2024 HMPPS "spend over £25,000" export went from 2,030 issues to 42 in 4 groups, and opens with three visible choices. _R2.1, R3.7, R3.10, R4.4, R4.8, R4.9, R4.13_
    - Windows-1252 fallback with a review flag; grouped issues; two-digit years with a chosen century; currency symbols as per-row units; opt-in reversed negatives and left-out incomplete records, each listed; payment words and the sibling guard in the profiler.
    - Tests: decoding, two-digit years, symbols, negatives, left-out records, grouping, profiler ledgers; E2E: a messy spending export opens after the three choices.
  - [x] 8.6 The profiler never guesses: a role comes from a header that names it, or from values only when one column could hold it. Mostly blank columns are not suggested for required roles; a reading may leave one required role open; camelCase headers are split; generic quantity headers such as "Total Amount" give no unit. The mapping screen shows what each assigned column holds. _R3.11_
    - Checked Dec 4 on the downloaded files: the Nobel list is unresolved instead of "University · Wilhelm Conrad", HMPPS asks for the payer, and every bundled sample keeps its suggestion. Tests: wide table, blank alias column, ambiguous payer, camelCase.

## Notes

- Two tasks remain: 1.11 (deploy to Vercel, which needs the owner's account) and 6.4 (the Devpost write-up and demo video, which need the deployed URL). The dependency graph below orders them.
- Task 6.2b was split out of 6.2 so the GitHub check could be confirmed after the first push.
- Checks marked "one-off" in Milestone 8 were run for that change and not kept in the test suite.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.11"] },
    { "id": 1, "tasks": ["6.4"] }
  ]
}
```
