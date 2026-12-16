# Matpriser

A personal web app that reads Lidl's weekly offers and compares them with a watchlist.
UI in Swedish; code and docs in English. Domain terms: `GLOSSARY.md`. Decisions: `docs/adr/`.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env` and set `MATPRISER_PASSWORD` (the login password) and
   `MATPRISER_SESSION_SECRET` (32+ random characters; the file shows how to create one).

Every page except `/login` requires logging in. A login lasts 180 days per device;
changing `MATPRISER_SESSION_SECRET` logs out every device.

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
