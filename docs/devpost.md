# Devpost draft: DataTheater (Frankenstein category)

Copy the sections below into the Devpost form. Fill in the links once the app is deployed and the video is uploaded. Student details go in the submission form only, not in this repository.

---

## Tagline

Open a spreadsheet and watch its rows play out on a small stage, with every caption linked to the row it came from.

## Inspiration

A spreadsheet with a few hundred rows of who-sent-what-to-whom is easy to read one row at a time and hard to picture as a whole. Charts help when you already know your question. We wanted something you could open with no question at all, press Play, and start noticing things, without the tool making up anything the file doesn't say.

## What it does

You open a CSV or Excel file. DataTheater suggests what the rows describe (events, relationships, or transactions) and explains why, for example "Sender and Receiver look like the two sides of a transfer." You confirm or correct the column roles, and the rows become a cast on a 2D stage:

- **Events:** an employee and their department light up on the date of each record, and the caption uses the exact words in the row ("Alice · Transferred · Research").
- **Relationships:** lines connect pairs, one period at a time. A yearly trade table shows Bangladesh → Germany at 100 crates in 2024 and 230 in 2025, with "rose 130 crates (+130%)" and the subtraction and division behind it. A table with no dates opens as a still network with no fake timeline.
- **Transactions:** parcels move from sender to receiver. Selecting a person shows Received and Sent totals through the current date, each linked to its rows, and says plainly that an opening balance is unknown.

Everything on screen, whether a caption, a total, a line, or an insight, opens the original rows in one click. Download a sample, change a row, and upload it again: the cast, the numbers, and the evidence follow the file, whatever it is named.

## How we built it (the Frankenstein part)

Three parts that don't usually live together:

1. **A spreadsheet reader** that works out roles from structure, not subject: header names, the kinds of values in each column, and which columns appear together. It uses PapaParse for CSV and SheetJS for Excel, with worksheet choice, header-row choice, typed Excel dates, and formula results.
2. **A data engine** in plain TypeScript that validates every row and turns the file into one shared model. Facts, totals, and comparisons are each tied to the record IDs they came from.
3. **A game-like stage** in React and SVG with a proscenium, spotlights, moving parcels, and a timeline you can play, pause, and scrub, plus an inspector that shows the evidence.

The parts meet at a single boundary: the stage only ever receives a validated model and a moment number. It never reads raw data or decides what a column means. Next.js 16 serves it as a static app with no server-side data handling.

## Challenges we ran into

- **Not inventing meaning.** It's tempting to call "Transferred" a move between departments, show a balance, or add up two years of trade. The rules we kept to: show unfamiliar actions verbatim, keep a year's value separate from a sum across years, never divide by a zero baseline, never add different units, and say "first recorded here" instead of "started".
- **Recognizing structure without seeing the subject.** "Year, Exporter, Importer, Crates" could be a yearly connection or a transfer. We score header matches, related-role matches, and value types, show both readings, and let the user choose.
- **Clickable SVG.** Playwright found that a horizontal line with only a stroke can't be clicked (its bounding box has zero height), and that a transfer's label could sit outside its hit area. Both needed real hit shapes.

## Accomplishments that we're proud of

- The edit-and-reupload loop works with no code change. Change Bob's shipment to go to Dana, and Dana joins the cast, Bob's Sent total changes, and the evidence shows the edited row.
- No uploaded data leaves the tab. A test uploads a unique marker string and checks every network request for it.
- The same experience works by keyboard and on a phone: a text event list mirrors the stage, the inspector returns focus to what opened it, and details open as a bottom sheet that keeps your place in time.

## What we learned

Writing the "what a player sees" walk-through before any code settled most of the hard questions early, such as whether a department area should imply someone is "currently in" it. Fixture-based tests written straight from that walk-through caught regressions that a manual demo would have missed.

## What's next

**AI assistance.** This first release has no AI inside the app. Column suggestions come from fixed rules, so the same file always gets the same reading, and every fact on stage links back to its rows. Next, we'll add AI on top of those rules, where they fall short:

- **Mapping:** suggest roles for headers our English word lists miss, such as `amt` or `Empfänger`, and give the reason for each. You still confirm every role.
- **Questions:** ask "What had Bob sent by Jan 2?" and the AI uses the same controls you have: it selects Bob and moves the stage to Jan 2. The total is the engine's own, with its rows one click away.
- **Names:** point out names that may refer to the same entity, such as `Acme Ltd` and `ACME Limited`, for you to merge or keep apart.

AI will only make suggestions and use the controls. Every caption, total, and insight will still be computed from the rows and link back to them. AI help will be off until you turn it on, and the app will show exactly what it would send before anything leaves the tab.

**Also planned:** a fourth adapter for measurements over time (population by country and year) on the same stage, support for times of day, and refund semantics for negative transfers.

## How Kiro helped

- **Spec first.** Before writing code, Kiro described what a player would see with each sample file and raised six ambiguities that would change the experience. Our answers became steering rules, and then a spec: requirements written as things a user sees or does, a design that walks each sample through the model down to record IDs, and tasks that tie each milestone to a visible result and its tests.
- **Steering kept the boundaries.** The engine never imports React, the stage never parses data, and row values never reach the console. Kiro followed these through six milestones without being reminded.
- **Tests found real bugs.** Kiro wrote Vitest fixtures for every sample and Playwright journeys on desktop and phone viewports, then fixed what they found: an unclickable horizontal link, a transfer label outside its hit area, a phone sheet that covered the timeline, and a worksheet whose table started in column C producing blank columns. When a failure was in a test rather than the app, Kiro fixed the test and said so.
- **A hook.** A Kiro hook runs when an engine file is saved and has Kiro run the tests and fix any failure before finishing.

## Built with

Kiro, Next.js 16, React 19, TypeScript, PapaParse, SheetJS Community Edition, SVG, Vitest, Playwright, Vercel.

## Links

- App: _Vercel URL_
- Repository: https://github.com/ahnaafarafee/DataTheater (the `.kiro/` folder is at the root)
- Video: _YouTube URL_

---

# Demo script (under 3 minutes)

| Time | Show | Say |
|---|---|---|
| 0:00–0:20 | Home page, then **Play** on Supplies ledger. | "A spreadsheet of who sent supplies to whom. DataTheater turns the rows into a cast you can play." |
| 0:20–1:00 | Press Play and watch the parcels. Pause on Jan 2, select Bob: Received 100, Sent 60. Click **Show Record 3**. | "Totals run through the date on screen. No balance, because the file doesn't record one. Every number opens its row." |
| 1:00–1:40 | Download the sample, edit record 3 to `2026-01-02,Bob,Dana,90`, save it as `dana.csv`, and upload it. Show the suggested mapping, then **Open theater**. On Jan 2, Dana receives 90; Bob's Sent total is 90. | "Same code path for samples and uploads. The file decides the cast." |
| 1:40–2:10 | Open Trade connections. Step to 2025 and click **Show the calculation**. Briefly show Partnerships with no timeline. | "A different structure on the same stage. 230 − 100 = 130, and 130%. With no dates, there's no fake timeline." |
| 2:10–2:40 | Show `.kiro/specs/datatheater/requirements.md` R12, then `tests/engine/transaction.test.ts` "the Dana edit…" running green. | "Kiro turned the brief into this spec, then wrote the tests that check each line of it." |
| 2:40–2:55 | Back to the app. | "Data stays in the tab. Try it with your own file." |
