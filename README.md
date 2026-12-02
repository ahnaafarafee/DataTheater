# DataTheater

Open a spreadsheet and watch its rows play out on a small stage. Every name, number, and caption links back to the row it came from.

Uploaded files are read in the browser tab. Their contents are never sent over the network.

> Work in progress for Kiroween 2026. The spec lives in [`.kiro/specs/datatheater`](.kiro/specs/datatheater).

## Commands

| Command | Purpose |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Start the dev server at http://localhost:3000 |
| `npm test` | Run the engine tests (Vitest) once |
| `npm run test:e2e` | Build, start, and run the Playwright journeys (run `npx playwright install chromium` first) |
| `npm run build` | Production build |
| `npm run lint` | Lint |
| `npm run typecheck` | Type-check without emitting |

## Samples

Fictional sample files live in [`public/samples`](public/samples). Download one, change it, and upload it again.

## License

MIT. See [LICENSE](LICENSE).
