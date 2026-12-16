# 1. Stack: Next.js + Drizzle + SQLite

Status: accepted (2026-12-16)

## Decision

- Next.js (App Router) + TypeScript for the web UI and server code in one project.
- Drizzle ORM with better-sqlite3. SQLite for now, run locally.
- Tailwind CSS for styling; mobile-friendly.
- Vitest for tests; adapters are tested against saved raw responses (fixtures).
- UI text in Swedish; code, comments and docs in English.

## Why

One project and one dev command for a single, non-coding owner. A move to MySQL or Postgres is expected later, so the database code stays portable:

- Money is stored as integer öre, never floats.
- No SQLite-only features (loose typing, `json_*` functions, rowid tricks).
- All access goes through Drizzle, so changing the database means changing the driver and the dialect.
