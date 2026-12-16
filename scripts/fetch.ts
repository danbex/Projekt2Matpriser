/**
 * `npm run fetch`: fetches this week's offers and prints a Swedish summary,
 * ending with the watchlist report.
 * Exits with a non-zero code when the fetch fails.
 */
import { DEFAULT_DB_FILE, openDb } from "../src/db/client";
import { createCoreService, FetchFailedError } from "../src/core/service";

async function main() {
  const service = createCoreService({ db: openDb(DEFAULT_DB_FILE), fetcher: fetch });
  try {
    const result = await service.runFetch();
    console.log(result.message);
    console.log();
    console.log(result.watchlistMessage);
  } catch (err) {
    if (!(err instanceof FetchFailedError)) throw err;
    console.error(`Hämtningen misslyckades: ${err.message}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Oväntat fel:", err);
  process.exitCode = 1;
});
