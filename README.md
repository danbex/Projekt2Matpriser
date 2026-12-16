# Matpriser

A personal web app that reads Lidl's weekly offers and (soon) compares them with a watchlist.
UI in Swedish; code and docs in English. Domain terms: `GLOSSARY.md`. Decisions: `docs/adr/`.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Install dependencies (once). |
| `npm run dev` | Start the web app at http://localhost:3000. |
| `npm run fetch` | Fetch this week's Lidl offers into `data/matpriser.db` and print a summary. |
| `npm test` | Run the tests (never touch the network). |
| `npm run typecheck` | Type-check the project. |
| `npm run db:generate` | Generate a Drizzle migration after changing `src/db/schema.ts`. |

The database is created and migrated automatically on first use.

## When Lidl changes its website

1. `npx tsx scripts/save-lidl-fixtures.ts` saves new sample responses to `src/adapters/__fixtures__/lidl/`.
2. Update `src/adapters/lidl.ts` (and test expectations that refer to this week's products) until `npm test` passes.
