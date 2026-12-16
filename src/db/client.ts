import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema>;

export const DEFAULT_DB_FILE = join(process.cwd(), "data", "matpriser.db");

/** Opens the database (":memory:" for tests) and applies pending Drizzle migrations. */
export function openDb(file: string = DEFAULT_DB_FILE): Db {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = drizzle(new Database(file), { schema });
  migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
  return db;
}
