import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// Portability (ADR 0001): money is integer öre, dates are ISO text,
// and nothing here relies on SQLite-only features.

export const stores = sqliteTable(
  "stores",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    chain: text("chain").notNull(),
    chainStoreId: text("chain_store_id").notNull(),
    name: text("name").notNull(),
    address: text("address").notNull(),
  },
  (t) => [uniqueIndex("stores_chain_store_uq").on(t.chain, t.chainStoreId)],
);

export const offers = sqliteTable(
  "offers",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    chain: text("chain").notNull(),
    storeId: integer("store_id")
      .notNull()
      .references(() => stores.id),
    chainProductId: text("chain_product_id").notNull(),
    title: text("title").notNull(),
    brand: text("brand"),
    imageUrl: text("image_url"),
    category: text("category"),
    /** Price per item in öre, after multi-buy and Lidl Plus. */
    price: integer("price").notNull(),
    regularPrice: integer("regular_price"),
    memberOnly: integer("member_only", { mode: "boolean" }).notNull(),
    multiBuyText: text("multi_buy_text"),
    multiBuyQuantity: integer("multi_buy_quantity"),
    packaging: text("packaging"),
    unit: text("unit", { enum: ["kg", "l", "st"] }).notNull(),
    /** Öre per unit. */
    unitPrice: integer("unit_price").notNull(),
    /** First valid day, YYYY-MM-DD (Swedish time). */
    validFrom: text("valid_from").notNull(),
    /** Last valid day, YYYY-MM-DD (Swedish time). */
    validUntil: text("valid_until").notNull(),
    fetchedAt: text("fetched_at").notNull(),
  },
  (t) => [
    uniqueIndex("offers_chain_product_period_uq").on(
      t.chain,
      t.chainProductId,
      t.validFrom,
      t.validUntil,
    ),
  ],
);

export const fetchRuns = sqliteTable("fetch_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  chain: text("chain").notNull(),
  storeId: integer("store_id")
    .notNull()
    .references(() => stores.id),
  /** ISO week, e.g. "2026-W51". */
  week: text("week").notNull(),
  startedAt: text("started_at").notNull(),
  finishedAt: text("finished_at"),
  offerCount: integer("offer_count"),
  skippedCount: integer("skipped_count"),
  status: text("status", { enum: ["running", "ok", "failed"] }).notNull(),
  error: text("error"),
});

/** A product the owner follows (Bevakning). Word lists are JSON arrays of text. */
export const watchlistItems = sqliteTable("watchlist_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  searchWords: text("search_words", { mode: "json" }).$type<string[]>().notNull(),
  excludeWords: text("exclude_words", { mode: "json" }).$type<string[]>().notNull(),
  brand: text("brand"),
  unit: text("unit", { enum: ["kg", "l", "st"] }).notNull(),
  /** Target unit price in öre per unit. */
  targetPrice: integer("target_price").notNull(),
  createdAt: text("created_at").notNull(),
});
