import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { openDb } from "../db/client";
import { createCoreService, type HttpFetcher } from "./service";

// Fixtures: real Lidl search API responses saved during week 51, 2026.
const FIXTURE_DIR = join(__dirname, "..", "adapters", "__fixtures__", "lidl");
type Page = { numFound: number; offset: number; items: LidlItem[] };
type LidlItem = {
  gridbox: { data: { [key: string]: unknown; fullTitle?: string; category?: string; price: { price?: number } } };
};

function loadPages(): Page[] {
  return readdirSync(FIXTURE_DIR)
    .sort()
    .map((f) => JSON.parse(readFileSync(join(FIXTURE_DIR, f), "utf8")));
}

/** Serves saved pages by the `offset` query parameter. Never touches the network. */
function fixtureFetcher(pages: Page[] = loadPages()) {
  const requested: string[] = [];
  const fetcher: HttpFetcher = async (url) => {
    requested.push(url);
    const offset = Number(new URL(url).searchParams.get("offset"));
    const page = pages.find((p) => p.offset === offset);
    if (!page) return new Response("not found", { status: 404 });
    return Response.json(page);
  };
  return { fetcher, requested };
}

const WEEK_51 = new Date("2026-12-16T10:00:00Z");

function makeService(fetcher: HttpFetcher, now: Date = WEEK_51) {
  return createCoreService({ db: openDb(":memory:"), fetcher, now: () => now });
}

function offerTitled<T extends { title: string }>(offers: T[], title: string): T {
  const offer = offers.find((o) => o.title === title);
  if (!offer) throw new Error(`No offer titled ${title}`);
  return offer;
}

describe("getWeekOffers", () => {
  it("says nothing has been fetched for the current week", () => {
    const service = makeService(fixtureFetcher().fetcher);
    expect(service.getWeekOffers()).toEqual({
      week: { year: 2026, week: 51, start: "2026-12-14", end: "2026-12-20" },
      store: {
        chain: "lidl",
        chainStoreId: "SE00158",
        name: "Lidl Sundsvall Kolvägen",
        address: "Kolvägen 14A, Sundsvall",
      },
      offers: [],
      lastFetchedAt: null,
    });
  });

  it("does not show last week's offers in a new week", async () => {
    const db = openDb(":memory:");
    await createCoreService({ db, fetcher: fixtureFetcher().fetcher, now: () => WEEK_51 }).runFetch();
    const nextMonday = createCoreService({
      db,
      fetcher: fixtureFetcher().fetcher,
      now: () => new Date("2026-12-21T06:00:00Z"),
    });
    expect(nextMonday.getWeekOffers()).toMatchObject({ week: { week: 52 }, offers: [], lastFetchedAt: null });
  });
});

describe("runFetch", () => {
  let pages: Page[];
  beforeEach(() => {
    pages = loadPages();
  });

  it("stores this week's food offers from every page and reports a Swedish summary", async () => {
    const { fetcher, requested } = fixtureFetcher(pages);
    const service = makeService(fetcher);

    const result = await service.runFetch();

    expect(requested.map((u) => new URL(u).searchParams.get("offset"))).toEqual([
      "0", "60", "120", "180", "240", "300", "360", "420",
    ]);
    expect(result.message).toBe("Vecka 51: 113 erbjudanden hämtade");
    const { offers } = service.getWeekOffers();
    expect(offers).toHaveLength(113);
    const titles = offers.map((o) => o.title);
    expect(titles).toContain("FAVORINA Mjölkchokladfigurer");
    expect(titles).toContain("Plommon"); // fruit & veg counts as food
    expect(titles).not.toContain("Apelsiner"); // valid next week only
    expect(titles).not.toContain("Julstjärna Jester"); // plants & flowers
    expect(titles).not.toContain("Flytande tvättmedel"); // filed under Food by Lidl
    expect(titles).not.toContain("MAX'S WORLD Torrfoder hund"); // pet food
  });

  describe("normalized offers", () => {
    async function fetchedOffers() {
      const service = makeService(fixtureFetcher(pages).fetcher);
      await service.runFetch();
      return service.getWeekOffers().offers;
    }

    it("stores prices in öre and parses Lidl's jämförpris text", async () => {
      const offer = offerTitled(await fetchedOffers(), "FAVORINA Mjölkchokladfigurer");
      expect(offer).toMatchObject({
        chain: "lidl",
        chainProductId: "11000936",
        brand: "FAVORINA",
        price: 1990, // 19,90 kr
        unit: "kg",
        unitPrice: 15920, // "159,20 kr/kg"
        packaging: "125 g",
        memberOnly: false,
        regularPrice: null,
        multiBuyText: null,
        validFrom: "2026-12-14",
        validUntil: "2026-12-20",
      });
      expect(offer.imageUrl).toMatch(/^https:\/\/www\.lidl\.se\//);
    });

    it("computes a unit price from the package size when Lidl gives none", async () => {
      const offers = await fetchedOffers();
      expect(offerTitled(offers, "Paprikamix")).toMatchObject({ price: 3490, unit: "kg", unitPrice: 3490 }); // 1 kg
      expect(offerTitled(offers, "MATRIKET Julmjölk")).toMatchObject({ price: 1190, unit: "l", unitPrice: 1190 }); // 1 l
      expect(offerTitled(offers, "Pak Choi 2-pack")).toMatchObject({ price: 990, unit: "st", unitPrice: 495 }); // 2-pack
      expect(offerTitled(offers, "COLGATE Tandborste ZigZag").unit).toBe("st"); // "1 styck"
    });

    it("treats weighed goods ('/kg') as priced per unit", async () => {
      const offers = await fetchedOffers();
      expect(offerTitled(offers, "KROON Edamer ost")).toMatchObject({ price: 9900, unit: "kg", unitPrice: 9900 });
      expect(offerTitled(offers, "Gurka")).toMatchObject({ price: 990, unit: "st", unitPrice: 990 });
    });

    it("flags Lidl Plus offers as member-only and prices them at the member price", async () => {
      const offers = await fetchedOffers();
      expect(offerTitled(offers, "VALIO Smör")).toMatchObject({
        memberOnly: true,
        price: 3790,
        unit: "kg",
        unitPrice: 7580,
      });
      // Non-members pay 59,90 kr/kg; members 44,92 kr/kg.
      expect(offerTitled(offers, "MATRIKET Julskinka med svål")).toMatchObject({
        memberOnly: true,
        price: 4492,
        regularPrice: 5990,
        unit: "kg",
        unitPrice: 4492,
      });
    });

    it("converts multi-buy offers to a per-item price and keeps the original text", async () => {
      const offers = await fetchedOffers();
      // "3 för 30 kr", 500 g each.
      expect(offerTitled(offers, "Risgröt")).toMatchObject({
        multiBuyText: "3 för 30 kr",
        multiBuyQuantity: 3,
        price: 1000,
        unit: "kg",
        unitPrice: 2000,
        memberOnly: true,
      });
      // "2 för 18 kr", 300 ml each.
      expect(offerTitled(offers, "MATRIKET Gräddfil")).toMatchObject({
        multiBuyText: "2 för 18 kr",
        multiBuyQuantity: 2,
        price: 900,
        unit: "l",
        unitPrice: 3000,
      });
      // "3 för 35 kr": 11,666… kr rounds to 11,67 kr.
      expect(offerTitled(offers, "Sill i glasburk")).toMatchObject({ multiBuyText: "3 för 35 kr", price: 1167 });
    });

    it("stores the regular price when Lidl provides it", async () => {
      const offers = await fetchedOffers();
      expect(offerTitled(offers, "Plommon")).toMatchObject({ price: 1990, regularPrice: 3490 });
      expect(offerTitled(offers, "Kiwi")).toMatchObject({ price: 1490, regularPrice: 2190, unitPrice: 2980 });
    });

    it("gives offers without a campaign period the fetched week", async () => {
      const offer = offerTitled(await fetchedOffers(), "Valnötsbröd");
      expect(offer).toMatchObject({ validFrom: "2026-12-14", validUntil: "2026-12-20" });
    });
  });

  it("updates offers on a re-fetch of the same week and never duplicates them", async () => {
    const db = openDb(":memory:");
    const service = createCoreService({ db, fetcher: fixtureFetcher(pages).fetcher, now: () => WEEK_51 });
    await service.runFetch();

    // Lidl changes a price during the week.
    const changed = loadPages();
    for (const page of changed)
      for (const item of page.items)
        if (item.gridbox.data.fullTitle === "Paprikamix") item.gridbox.data.price.price = 29.9;
    const again = createCoreService({ db, fetcher: fixtureFetcher(changed).fetcher, now: () => WEEK_51 });
    await again.runFetch();

    const { offers } = again.getWeekOffers();
    expect(offers).toHaveLength(113);
    expect(offerTitled(offers, "Paprikamix").price).toBe(2990);
  });

  it("records each fetch as a fetch run", async () => {
    const service = makeService(fixtureFetcher(pages).fetcher);
    await service.runFetch();

    expect(service.listFetchRuns()).toEqual([
      expect.objectContaining({
        chain: "lidl",
        week: "2026-W51",
        startedAt: "2026-12-16T10:00:00.000Z",
        finishedAt: "2026-12-16T10:00:00.000Z",
        offerCount: 113,
        skippedCount: 0,
        status: "ok",
        error: null,
      }),
    ]);
    expect(service.getWeekOffers().lastFetchedAt).toBe("2026-12-16T10:00:00.000Z");
  });

  it("skips food offers that can't be parsed and counts them in the summary", async () => {
    for (const item of pages[0].items) {
      const data = item.gridbox.data;
      if (data.fullTitle === "FAVORINA Mjölkchokladfigurer") delete data.fullTitle;
      if (data.fullTitle === "Ministollen") delete data.price.price; // no price at all
    }
    const service = makeService(fixtureFetcher(pages).fetcher);

    const result = await service.runFetch();

    expect(result.skippedCount).toBe(2);
    expect(result.message).toBe("Vecka 51: 111 erbjudanden hämtade, 2 erbjudanden kunde inte läsas");
    expect(service.listFetchRuns()[0]).toMatchObject({ status: "ok", offerCount: 111, skippedCount: 2 });
  });

  describe("failures", () => {
    async function expectFailedFetch(fetcher: HttpFetcher, message: RegExp) {
      const service = makeService(fetcher);
      await expect(service.runFetch()).rejects.toThrow(message);
      const [run] = service.listFetchRuns();
      expect(run).toMatchObject({ week: "2026-W51", status: "failed", offerCount: null });
      expect(run.error).toMatch(message);
      expect(run.finishedAt).not.toBeNull();
      expect(service.getWeekOffers()).toMatchObject({ offers: [], lastFetchedAt: null });
    }

    it("fails clearly on an HTTP error", async () => {
      await expectFailedFetch(
        async () => new Response("Service Unavailable", { status: 503 }),
        /Kunde inte hämta erbjudanden från Lidl: servern svarade med HTTP 503/,
      );
    });

    it("fails clearly when Lidl can't be reached", async () => {
      await expectFailedFetch(async () => {
        throw new TypeError("fetch failed");
      }, /Kunde inte nå Lidl: fetch failed/);
    });

    it("fails clearly on a malformed response", async () => {
      await expectFailedFetch(
        async () => Response.json({ results: [] }),
        /Lidl skickade data i ett oväntat format .*Lidl-adaptern behöver troligen uppdateras/,
      );
    });

    it("fails clearly on a response that is not JSON", async () => {
      await expectFailedFetch(
        async () => new Response("<html>Maintenance</html>"),
        /Lidl skickade ett svar som inte är JSON/,
      );
    });

    it("treats zero food offers as a failure", async () => {
      const items = pages.flatMap((p) => p.items).filter((i) => i.gridbox.data.category === "NonFood");
      await expectFailedFetch(
        fixtureFetcher([{ ...pages[0], offset: 0, numFound: items.length, items }]).fetcher,
        /Lidl returnerade inga matvaruerbjudanden för vecka 51/,
      );
    });

    it("keeps last week's data intact when a later fetch fails", async () => {
      const db = openDb(":memory:");
      const ok = createCoreService({ db, fetcher: fixtureFetcher(pages).fetcher, now: () => WEEK_51 });
      await ok.runFetch();
      const broken = createCoreService({
        db,
        fetcher: async () => new Response("", { status: 500 }),
        now: () => new Date("2026-12-17T08:00:00Z"),
      });

      await expect(broken.runFetch()).rejects.toThrow(/HTTP 500/);

      const week = broken.getWeekOffers();
      expect(week.offers).toHaveLength(113);
      expect(week.lastFetchedAt).toBe("2026-12-16T10:00:00.000Z");
      expect(broken.listFetchRuns().map((r) => r.status)).toEqual(["failed", "ok"]);
    });
  });
});
