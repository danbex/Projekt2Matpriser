/**
 * The core service: the single entry point the CLI and the web pages use,
 * and the seam all tests go through.
 */
import { and, desc, eq, gte, lte } from "drizzle-orm";
import { createLidlAdapter } from "../adapters/lidl";
import { AdapterError, type ChainAdapter, type HttpFetcher } from "../adapters/types";
import { CONFIGURED_STORE } from "../config";
import type { Db } from "../db/client";
import { weeklyReportText } from "./report-text";
import { fetchRuns, offers, stores, watchlistItems } from "../db/schema";
import type { Offer, Store } from "../domain/offer";
import {
  byName,
  cheapestFirst,
  matches,
  type MatchCriteria,
  type WatchlistInput,
  type WatchlistItem,
} from "../domain/watchlist";
import { weekKey, weekOf, type OfferWeek } from "../domain/week";

export type { HttpFetcher } from "../adapters/types";
export type { MatchCriteria, WatchlistInput, WatchlistItem } from "../domain/watchlist";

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
  /** Swedish watchlist summary and list for the terminal. */
  watchlistMessage: string;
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

/** A watchlist item and this week's offers matching it, cheapest first (never empty). */
export type ReportEntry = { item: WatchlistItem; offers: StoredOffer[] };

/** This week's watchlist items in the three groups of the main page (ADR 0003). */
export type WeeklyReport = WeekOffersInfo & {
  /** Bra pris 🔥: the cheapest match is at or below target. */
  goodPrice: ReportEntry[];
  /** På erbjudande, men över målpris. */
  overTarget: ReportEntry[];
  /** Inte på erbjudande denna vecka. */
  notOnOffer: WatchlistItem[];
};

type WeekOffersInfo = Omit<WeekOffers, "offers">;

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

  /** Offers valid during the current week, sorted by title. */
  function weekOfferRows(): StoredOffer[] {
    const week = weekOf(now());
    return db
      .select()
      .from(offers)
      .where(and(lte(offers.validFrom, week.end), gte(offers.validUntil, week.start)))
      .orderBy(offers.title, offers.id)
      .all()
      .map(({ storeId: _storeId, ...offer }) => offer);
  }

  /** When the week's offers were last fetched successfully (ISO), or null. */
  function lastFetchedAt(week: OfferWeek): string | null {
    const lastRun = db
      .select({ finishedAt: fetchRuns.finishedAt })
      .from(fetchRuns)
      .where(and(eq(fetchRuns.week, weekKey(week)), eq(fetchRuns.status, "ok")))
      .orderBy(desc(fetchRuns.id))
      .limit(1)
      .get();
    return lastRun?.finishedAt ?? null;
  }

  /** All watchlist items, in Swedish alphabetical order. */
  function watchlist(): WatchlistItem[] {
    return db.select().from(watchlistItems).all().sort(byName);
  }

  /** The watchlist grouped by this week's matches, each group in Swedish name order. */
  function weeklyReport(): WeeklyReport {
    const week = weekOf(now());
    const weekOffers = weekOfferRows();
    const report: WeeklyReport = {
      week,
      store,
      lastFetchedAt: lastFetchedAt(week),
      goodPrice: [],
      overTarget: [],
      notOnOffer: [],
    };
    for (const item of watchlist()) {
      const itemMatches = weekOffers.filter((offer) => matches(offer, item)).sort(cheapestFirst);
      if (itemMatches.length === 0) report.notOnOffer.push(item);
      else if (itemMatches[0].unitPrice <= item.targetPrice) report.goodPrice.push({ item, offers: itemMatches });
      else report.overTarget.push({ item, offers: itemMatches });
    }
    return report;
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
        return {
          week,
          offerCount: found.length,
          skippedCount: skipped,
          message,
          watchlistMessage: weeklyReportText(weeklyReport()),
        };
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
      return { week, store, offers: weekOfferRows(), lastFetchedAt: lastFetchedAt(week) };
    },

    /** Adds a watchlist item. */
    addWatchlistItem(input: WatchlistInput): WatchlistItem {
      return db
        .insert(watchlistItems)
        .values({ ...input, createdAt: now().toISOString() })
        .returning()
        .get();
    },

    /** Replaces a watchlist item's fields. Throws when the item does not exist. */
    updateWatchlistItem(id: number, input: WatchlistInput): WatchlistItem {
      const row = db.update(watchlistItems).set(input).where(eq(watchlistItems.id, id)).returning().get();
      if (!row) throw new Error(`Bevakningen ${id} finns inte`);
      return row;
    },

    /** Deletes a watchlist item. Deleting a missing item does nothing. */
    deleteWatchlistItem(id: number): void {
      db.delete(watchlistItems).where(eq(watchlistItems.id, id)).run();
    },

    /** The watchlist grouped by this week's matches, each group in Swedish name order. */
    getWeeklyReport: weeklyReport,

    /** This week's offers that match the criteria, cheapest first. For the live preview. */
    previewMatches(criteria: MatchCriteria): StoredOffer[] {
      return weekOfferRows()
        .filter((offer) => matches(offer, criteria))
        .sort(cheapestFirst);
    },

    /** All watchlist items, in Swedish alphabetical order. */
    listWatchlist: watchlist,

    /** All fetch runs, newest first. */
    listFetchRuns(): FetchRun[] {
      return db.select().from(fetchRuns).orderBy(desc(fetchRuns.id)).all();
    },
  };
}

export type CoreService = ReturnType<typeof createCoreService>;
