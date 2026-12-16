import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { openDb } from "../db/client";
import { createCoreService, type HttpFetcher, type WatchlistInput } from "./service";

// Fixtures: real Lidl search API responses saved during week 51, 2026.
const FIXTURE_DIR = join(__dirname, "..", "adapters", "__fixtures__", "lidl");
const PAGES: { offset: number }[] = readdirSync(FIXTURE_DIR)
  .sort()
  .map((f) => JSON.parse(readFileSync(join(FIXTURE_DIR, f), "utf8")));

const fixtureFetcher: HttpFetcher = async (url) => {
  const page = PAGES.find((p) => p.offset === Number(new URL(url).searchParams.get("offset")));
  return page ? Response.json(page) : new Response("not found", { status: 404 });
};

const WEEK_51 = new Date("2026-12-16T10:00:00Z");

function makeService() {
  return createCoreService({ db: openDb(":memory:"), fetcher: fixtureFetcher, now: () => WEEK_51 });
}

async function fetchedService() {
  const service = makeService();
  await service.runFetch();
  return service;
}

function item(overrides: Partial<WatchlistInput> = {}): WatchlistInput {
  return {
    name: "Smör",
    searchWords: ["smör"],
    excludeWords: [],
    brand: null,
    unit: "kg",
    targetPrice: 6000,
    ...overrides,
  };
}

describe("watchlist", () => {
  it("adds items and lists them by name", () => {
    const service = makeService();
    service.addWatchlistItem(item({ name: "Smör" }));
    service.addWatchlistItem(item({ name: "Ägg", searchWords: ["ägg"], unit: "st", targetPrice: 150 }));
    service.addWatchlistItem(item({ name: "Bacon", searchWords: ["bacon"] }));

    expect(service.listWatchlist()).toEqual([
      expect.objectContaining({ name: "Bacon" }),
      expect.objectContaining({ name: "Smör", searchWords: ["smör"], excludeWords: [], brand: null, unit: "kg", targetPrice: 6000 }),
      expect.objectContaining({ name: "Ägg", unit: "st", targetPrice: 150 }),
    ]);
  });

  it("edits an item", () => {
    const service = makeService();
    const { id } = service.addWatchlistItem(item());

    service.updateWatchlistItem(id, item({ name: "Smör, Valio", brand: "Valio", targetPrice: 7000 }));

    expect(service.listWatchlist()).toEqual([
      expect.objectContaining({ id, name: "Smör, Valio", brand: "Valio", targetPrice: 7000 }),
    ]);
  });

  it("deletes an item", () => {
    const service = makeService();
    const butter = service.addWatchlistItem(item());
    service.addWatchlistItem(item({ name: "Bacon", searchWords: ["bacon"] }));

    service.deleteWatchlistItem(butter.id);

    expect(service.listWatchlist().map((i) => i.name)).toEqual(["Bacon"]);
  });
});

describe("matching", () => {
  const titles = (offers: { title: string }[]) => offers.map((o) => o.title);

  it("ignores case, including å, ä and ö", async () => {
    const service = await fetchedService();
    expect(titles(service.previewMatches(item({ searchWords: ["SMÖR"] })))).toEqual([
      "MATRIKET Svenskt smör",
      "VALIO Smör",
    ]);
    expect(titles(service.previewMatches(item({ searchWords: ["Kycklingfärs"] })))).toEqual([
      "Färsk kycklingfärs",
    ]);
  });

  it("treats å, ä and ö typed as letter + accent as the same letters", async () => {
    const service = await fetchedService();
    const decomposed = "ägg"; // "ägg" as a + combining diaeresis
    expect(titles(service.previewMatches(item({ searchWords: [decomposed], unit: "st" })))).toEqual([
      "Stjärnägg 15-pack",
      "Vardagsägg 15-pack",
      "DELUXE Vaktelägg",
    ]);
  });

  it("does not treat a, o and å, ä, ö as the same letters", async () => {
    const service = await fetchedService();
    expect(service.previewMatches(item({ searchWords: ["smor"] }))).toEqual([]);
  });

  it("never matches an offer containing an exclude word, even when it contains a search word", async () => {
    const service = await fetchedService();
    expect(
      titles(service.previewMatches(item({ searchWords: ["kyckling", "paj"], excludeWords: ["PAJ", "schnitzel"] }))),
    ).toEqual(["Färsk kycklingfärs", "MATRIKET Färsk kycklingbröstfilé", "MATRIKET Färsk kycklinglårfilé"]);
  });

  it("only matches offers of the brand, when one is set", async () => {
    const service = await fetchedService();
    expect(titles(service.previewMatches(item({ searchWords: ["smör"], brand: "valio" })))).toEqual(["VALIO Smör"]);
    expect(titles(service.previewMatches(item({ searchWords: ["bröd"], brand: "Pågen" })))).toEqual([
      "PÅGEN Vörtbröd",
    ]);
    // Offers without a brand never match an item with a brand.
    expect(service.previewMatches(item({ searchWords: ["kycklingfärs"], brand: "MATRIKET" }))).toEqual([]);
  });

  it("never matches an offer priced in another unit", async () => {
    const service = await fetchedService();
    expect(service.previewMatches(item({ searchWords: ["grädd"], unit: "kg" }))).toEqual([]);
    expect(service.previewMatches(item({ searchWords: ["ägg"], unit: "kg" }))).toEqual([]);
    expect(titles(service.previewMatches(item({ searchWords: ["grädd"], unit: "l" })))).toEqual([
      "MATRIKET Gräddfil",
      "MATRIKET Laktosfri vispgrädde",
      "MATRIKET Vispgrädde",
    ]);
  });
});

describe("getWeeklyReport", () => {
  it("groups watchlist items into good price, over target and not on offer", async () => {
    const service = await fetchedService();
    // Cheapest butter is MATRIKET Svenskt smör at 59,80 kr/kg: equal to target counts as good.
    service.addWatchlistItem(item({ name: "Smör", searchWords: ["smör"], targetPrice: 5980 }));
    // Cheapest cream is MATRIKET Gräddfil at 30,00 kr/l: one öre over target.
    service.addWatchlistItem(item({ name: "Grädde", searchWords: ["grädd"], unit: "l", targetPrice: 2999 }));
    service.addWatchlistItem(item({ name: "Ägg", searchWords: ["ägg"], unit: "st", targetPrice: 200 }));
    service.addWatchlistItem(item({ name: "Oxfilé", searchWords: ["oxfilé"], targetPrice: 30000 }));

    const report = service.getWeeklyReport();

    expect(report.week).toMatchObject({ week: 51 });
    expect(report.lastFetchedAt).toBe("2026-12-16T10:00:00.000Z");
    const summarize = (entries: typeof report.goodPrice) =>
      entries.map((e) => ({ name: e.item.name, offers: e.offers.map((o) => [o.title, o.unitPrice]) }));
    expect(summarize(report.goodPrice)).toEqual([
      {
        name: "Smör",
        offers: [
          ["MATRIKET Svenskt smör", 5980],
          ["VALIO Smör", 7580],
        ],
      },
      {
        name: "Ägg",
        offers: [
          ["Stjärnägg 15-pack", 166],
          ["Vardagsägg 15-pack", 166],
          ["DELUXE Vaktelägg", 277],
        ],
      },
    ]);
    expect(summarize(report.overTarget)).toEqual([
      {
        name: "Grädde",
        offers: [
          ["MATRIKET Gräddfil", 3000],
          ["MATRIKET Laktosfri vispgrädde", 3980],
          ["MATRIKET Vispgrädde", 3980],
        ],
      },
    ]);
    expect(report.notOnOffer.map((i) => i.name)).toEqual(["Oxfilé"]);
  });

  it("puts every item under not on offer before this week's offers are fetched", () => {
    const service = makeService();
    service.addWatchlistItem(item());
    expect(service.getWeeklyReport()).toMatchObject({
      goodPrice: [],
      overTarget: [],
      notOnOffer: [expect.objectContaining({ name: "Smör" })],
      lastFetchedAt: null,
    });
  });
});

describe("runFetch watchlist summary", () => {
  it("ends with a Swedish summary of the watchlist followed by the list, marking Lidl Plus prices ⭐", async () => {
    const service = makeService();
    service.addWatchlistItem(item({ name: "Smör", searchWords: ["smör"], targetPrice: 5980 }));
    service.addWatchlistItem(item({ name: "Grädde", searchWords: ["grädd"], unit: "l", targetPrice: 2999 }));
    service.addWatchlistItem(item({ name: "Ägg", searchWords: ["ägg"], unit: "st", targetPrice: 200 }));
    service.addWatchlistItem(item({ name: "Oxfilé", searchWords: ["oxfilé"], targetPrice: 30000 }));

    const result = await service.runFetch();

    expect(result.watchlistMessage).toBe(
      [
        "Vecka 51: 3 av dina varor på erbjudande, 2 under målpris 🔥",
        "",
        "Bra pris 🔥",
        "  Smör: MATRIKET Svenskt smör ⭐ 59,80 kr/kg (målpris 59,80 kr/kg) +1 till",
        "  Ägg: Stjärnägg 15-pack 1,66 kr/st (målpris 2 kr/st) +2 till",
        "På erbjudande, men över målpris",
        "  Grädde: MATRIKET Gräddfil ⭐ 30 kr/l (målpris 29,99 kr/l) +2 till",
        "Inte på erbjudande denna vecka",
        "  Oxfilé",
      ].join("\n"),
    );
  });

  it("leaves out empty groups", async () => {
    const service = makeService();
    service.addWatchlistItem(item({ name: "Oxfilé", searchWords: ["oxfilé"], targetPrice: 30000 }));

    const result = await service.runFetch();

    expect(result.watchlistMessage).toBe(
      ["Vecka 51: 0 av dina varor på erbjudande, 0 under målpris 🔥", "", "Inte på erbjudande denna vecka", "  Oxfilé"].join(
        "\n",
      ),
    );
  });

  it("tells the owner to add items when the watchlist is empty", async () => {
    const result = await makeService().runFetch();
    expect(result.watchlistMessage).toBe("Vecka 51: Du har inga bevakningar ännu. Lägg till dem på sidan Bevakningar.");
  });
});
