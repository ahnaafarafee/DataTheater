# DataTheater: technical steering

## Stack
- Next.js 16 (App Router), TypeScript in strict mode, React. Deploy on Vercel.
- CSV: PapaParse.
- XLSX: SheetJS Community Edition, installed from the official `cdn.sheetjs.com` tarball, vendored at `vendor/xlsx-0.20.3.tgz` so installs do not depend on the CDN. The public npm `xlsx` package is out of date and must not be used. Load it with a dynamic `import()` only when a workbook is opened.
- Stage: SVG rendered by React. Move to PixiJS only if profiling shows the stage is the bottleneck. Never maintain two renderers.
- Tests: Vitest for the engine (`lib/datatheater`). Playwright for a small set of end-to-end journeys.

## Boundaries
- `lib/datatheater/**` is plain TypeScript. It must not import React, Next.js, or the renderer.
- The renderer receives a validated `TheaterModel` and a `Moment` index. It never parses raw data or decides what a column means.
- Only `lib/datatheater/import` knows about PapaParse or SheetJS.
- View state (cursor, playback, selection, inspector) is separate from the model. Seeking, pausing, or resizing must never mutate model facts.
- All engine functions are deterministic. The same bytes and mapping produce the same model, captions, and layout.

## Conventions
- Engine functions are pure where practical and are covered by fixture-based tests.
- Raw cell values are stored once and rendered as text. Never render them as HTML.
- Keep one source of truth for the playback cursor. Clear timers on dataset change and unmount.
- Never write row values to `console` in committed code.

## Commands
- `npm run dev`: start the dev server (run it manually; it does not exit).
- `npm test`: run Vitest once (`vitest --run`).
- `npm run test:e2e`: run the Playwright journeys.
- `npm run build`: production build.
- `npm run lint`: lint the project.
