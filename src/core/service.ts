/**
 * The core service: the single entry point the CLI and the web pages use,
 * and the seam all tests go through.
 */
import { and, desc, eq, gte, lte } from "drizzle-orm";
import { createLidlAdapter } from "../adapters/lidl";
import { AdapterError, type ChainAdapter, type HttpFetcher } from "../adapters/types";
import { CONFIGURED_STORE } from "../config";
import type { Db } from "../db/client";
import { fetchRuns, offers, stores } from "../db/schema";
import type { Offer, Store } from "../domain/offer";
import { weekKey, weekOf, type OfferWeek } from "../domain/week";

export type { HttpFetcher } from "../adapters/types";

export type CoreServiceDeps = {
  db: Db;
  fetcher: HttpFetcher;
  now?: () => Date;
  store?: Store;
};

export type FetchSummary = {
  week: OfferWeek;
  offerCount: number;
  skippedCount: number;
  /** Swedish summary for the terminal. */
  message: string;
};

export type StoredOffer = Offer & { id: number; fetchedAt: string };

export type FetchRun = typeof fetchRuns.$inferSelect;

export type WeekOffers = {
  week: OfferWeek;
  store: Store;
  offers: StoredOffer[];
  /** When this week's offers were last fetched successfully (ISO), or null. */
  lastFetchedAt: string | null;
};

/** A fetch failed. The message is Swedish and meant for the owner. */
export class FetchFailedError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "FetchFailedError";
  }
}

export function createCoreService({ db, fetcher, now = () => new Date(), store = CONFIGURED_STORE }: CoreServiceDeps) {
  const adapter: ChainAdapter = createLidlAdapter(fetcher);

  function ensureStore(): number {
    const row = db
      .insert(stores)
      .values(store)
      .onConflictDoUpdate({
        target: [stores.chain, stores.chainStoreId],
        set: { name: store.name, address: store.address },
      })
      .returning({ id: stores.id })
      .get();
    return row.id;
  }

  function saveOffers(storeId: number, found: Offer[], fetchedAt: string) {
    db.transaction((tx) => {
      for (const offer of found) {
        const values = { ...offer, storeId, fetchedAt };
        tx.insert(offers)
          .values(values)
          .onConflictDoUpdate({
            target: [offers.chain, offers.chainProductId, offers.validFrom, offers.validUntil],
            set: values,
          })
          .run();
      }
    });
  }

  return {
    /** Fetches this week's offers from the configured store and stores them. */
    async runFetch(): Promise<FetchSummary> {
      const week = weekOf(now());
      const storeId = ensureStore();
      const run = db
        .insert(fetchRuns)
        .values({
          chain: adapter.chain,
          storeId,
          week: weekKey(week),
          startedAt: now().toISOString(),
          status: "running",
        })
        .returning({ id: fetchRuns.id })
        .get();

      try {
        const { offers: found, skipped } = await adapter.fetchOffers(store, week);
        const finishedAt = now().toISOString();
        saveOffers(storeId, found, finishedAt);
        db.update(fetchRuns)
          .set({ finishedAt, offerCount: found.length, skippedCount: skipped, status: "ok" })
          .where(eq(fetchRuns.id, run.id))
          .run();
        let message = `Vecka ${week.week}: ${found.length} erbjudanden hämtade`;
        if (skipped > 0) message += `, ${skipped} erbjudanden kunde inte läsas`;
        return { week, offerCount: found.length, skippedCount: skipped, message };
      } catch (cause) {
        const message =
          cause instanceof AdapterError
            ? cause.message
            : `Oväntat fel: ${(cause as Error)?.message ?? String(cause)}`;
        db.update(fetchRuns)
          .set({ finishedAt: now().toISOString(), status: "failed", error: message })
          .where(eq(fetchRuns.id, run.id))
          .run();
        throw new FetchFailedError(message, { cause });
      }
    },

    /** This week's stored offers, sorted by title, and when they were fetched. */
    getWeekOffers(): WeekOffers {
      const week = weekOf(now());
      const rows = db
        .select()
        .from(offers)
        .where(and(lte(offers.validFrom, week.end), gte(offers.validUntil, week.start)))
        .orderBy(offers.title, offers.id)
        .all();
      const lastRun = db
        .select({ finishedAt: fetchRuns.finishedAt })
        .from(fetchRuns)
        .where(and(eq(fetchRuns.week, weekKey(week)), eq(fetchRuns.status, "ok")))
        .orderBy(desc(fetchRuns.id))
        .limit(1)
        .get();
      return {
        week,
        store,
        offers: rows.map(({ storeId: _storeId, ...offer }) => offer),
        lastFetchedAt: lastRun?.finishedAt ?? null,
      };
    },

    /** All fetch runs, newest first. */
    listFetchRuns(): FetchRun[] {
      return db.select().from(fetchRuns).orderBy(desc(fetchRuns.id)).all();
    },
  };
}

export type CoreService = ReturnType<typeof createCoreService>;
