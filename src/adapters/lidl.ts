/**
 * Lidl adapter (ADR 0002). Reads Lidl's unofficial search API, which may
 * change without notice: the response shape is validated here, at the
 * boundary, so a change fails loudly instead of storing bad data.
 */
import { z } from "zod";
import type { Offer, Store } from "../domain/offer";
import { formatKronor, kronorToOre, unitPriceFor } from "../domain/unit-price";
import { overlapsWeek, swedishDate, type OfferWeek } from "../domain/week";
import { AdapterError, type AdapterResult, type ChainAdapter, type HttpFetcher } from "./types";

const SEARCH_URL = "https://www.lidl.se/q/api/search";

/** A normal browser-like request. No personal details (see spec: be polite to Lidl). */
export const LIDL_HEADERS: Record<string, string> = {
  Accept: "*/*",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
};

export function lidlSearchUrl(offset: number): string {
  const params = new URLSearchParams({
    offset: String(offset),
    fetchsize: "100",
    locale: "sv_SE",
    assortment: "SE",
    version: "v2.0.0",
  });
  return `${SEARCH_URL}?${params}`;
}

/** Lidl categories that are food. "P+F" (plants and flowers) and "NonFood" are dropped. */
const FOOD_CATEGORIES = new Set(["Food", "F+V"]);

/** Subcategories Lidl files under "Food" that are not food (detergent, toothpaste, pet food). */
const NON_FOOD_SUBCATEGORIES = new Set([
  "Hushåll",
  "Drogeri & Vård",
  "Husdjursartiklar",
  "Djurtillbehör",
  "Blommor & växter",
]);

/** Guards against endless paging if Lidl's numFound misbehaves. */
const MAX_PAGES = 50;

const pageSchema = z.object({
  numFound: z.number().int().nonnegative(),
  items: z.array(z.unknown()),
});

const textSchema = z.object({ text: z.string().optional() }).nullish();

const priceSchema = z.object({
  price: z.number().positive().optional(),
  oldPrice: z.number().positive().optional(),
  basePrice: textSchema,
  packaging: textSchema,
  discount: z.object({ deletedPrice: z.number().positive().optional() }).optional(),
});

const itemSchema = z.object({
  gridbox: z.object({
    data: z.object({
      productId: z.union([z.number(), z.string()]),
      fullTitle: z.string().min(1),
      category: z.string(),
      brand: z.object({ name: z.string() }).nullish(),
      image: z.string().nullish(),
      keyfacts: z.object({ wonCategoryPrimary: z.string().optional() }).nullish(),
      price: priceSchema,
      lidlPlus: z
        .array(z.object({ price: priceSchema, highlightText: z.string().optional() }))
        .optional(),
      stockAvailability: z
        .object({
          badgeInfoV2: z
            .array(z.object({ validFrom: z.number().optional(), validUntil: z.number().optional() }))
            .optional(),
        })
        .nullish(),
    }),
  }),
});

type LidlItem = z.infer<typeof itemSchema>["gridbox"]["data"];

const UPDATE_HINT = "Lidl-adaptern behöver troligen uppdateras.";

type LooseItem = {
  gridbox?: { data?: { category?: unknown; keyfacts?: { wonCategoryPrimary?: unknown } } };
};

/**
 * True for items that are clearly not food. Items whose category can't be
 * read are not dropped here: they go on to validation and count as skipped.
 */
function isNonFood(item: unknown): boolean {
  const data = (item as LooseItem)?.gridbox?.data;
  if (typeof data?.category !== "string") return false;
  if (!FOOD_CATEGORIES.has(data.category)) return true;
  const path = data.keyfacts?.wonCategoryPrimary;
  return typeof path === "string" && path.split("/").some((part) => NON_FOOD_SUBCATEGORIES.has(part));
}

export function createLidlAdapter(fetcher: HttpFetcher): ChainAdapter {
  async function fetchPage(offset: number) {
    let response: Response;
    try {
      response = await fetcher(lidlSearchUrl(offset), { headers: LIDL_HEADERS });
    } catch (cause) {
      throw new AdapterError(`Kunde inte nå Lidl: ${(cause as Error).message}`, { cause });
    }
    if (!response.ok) {
      throw new AdapterError(
        `Kunde inte hämta erbjudanden från Lidl: servern svarade med HTTP ${response.status}.`,
      );
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch (cause) {
      throw new AdapterError(`Lidl skickade ett svar som inte är JSON. ${UPDATE_HINT}`, { cause });
    }
    const page = pageSchema.safeParse(body);
    if (!page.success) {
      const issue = page.error.issues[0];
      throw new AdapterError(
        `Lidl skickade data i ett oväntat format (${issue.path.join(".") || "svaret"}: ${issue.message}). ${UPDATE_HINT}`,
      );
    }
    return page.data;
  }

  return {
    chain: "lidl",
    async fetchOffers(_store: Store, week: OfferWeek): Promise<AdapterResult> {
      const offers: Offer[] = [];
      let skipped = 0;
      let offset = 0;
      for (let pageNo = 0; ; pageNo++) {
        if (pageNo >= MAX_PAGES) {
          throw new AdapterError(`Lidl returnerade fler än ${MAX_PAGES} sidor. ${UPDATE_HINT}`);
        }
        const page = await fetchPage(offset);
        for (const raw of page.items) {
          if (isNonFood(raw)) continue;
          const parsed = itemSchema.safeParse(raw);
          const offer = parsed.success ? normalize(parsed.data.gridbox.data, week) : null;
          if (!offer) {
            skipped++;
            continue;
          }
          if (overlapsWeek(offer.validFrom, offer.validUntil, week)) offers.push(offer);
        }
        offset += page.items.length;
        if (page.items.length === 0 || offset >= page.numFound) break;
      }
      if (offers.length === 0) {
        throw new AdapterError(
          `Lidl returnerade inga matvaruerbjudanden för vecka ${week.week}. ${UPDATE_HINT}`,
        );
      }
      return { offers, skipped };
    },
  };
}

/** "2 för:" → 2 */
function multiBuyQuantity(highlightText: string | undefined): number | null {
  const match = /^\s*(\d+)\s*för\b/i.exec(highlightText ?? "");
  const quantity = match ? Number(match[1]) : null;
  return quantity && quantity > 1 ? quantity : null;
}

/** Normalizes one Lidl item, or returns null when it has no usable price. */
function normalize(item: LidlItem, week: OfferWeek): Offer | null {
  const member = item.lidlPlus?.find((lp) => lp.price.price !== undefined);
  const priced = member?.price ?? item.price;
  if (priced.price === undefined) return null;

  const multiBuy = multiBuyQuantity(member?.highlightText);
  const totalPrice = kronorToOre(priced.price);
  const price = multiBuy ? Math.round(totalPrice / multiBuy) : totalPrice;

  const deleted = item.price.discount?.deletedPrice ?? item.price.oldPrice;
  const regularKronor = deleted ?? (member ? item.price.price : undefined);
  const regularPrice = regularKronor !== undefined ? kronorToOre(regularKronor) : null;

  const packaging = priced.packaging?.text ?? item.price.packaging?.text ?? null;
  const statedUnitPrice = priced.basePrice?.text ?? item.price.basePrice?.text;
  const { unit, unitPrice } = unitPriceFor(price, statedUnitPrice, packaging);

  // Items sold "I butik" without a campaign badge carry no period: they are
  // in store now, so they belong to the requested week.
  const badge = item.stockAvailability?.badgeInfoV2?.find(
    (b) => b.validFrom !== undefined && b.validUntil !== undefined,
  );
  const validFrom = badge ? swedishDate(new Date(badge.validFrom! * 1000)) : week.start;
  const validUntil = badge ? swedishDate(new Date(badge.validUntil! * 1000)) : week.end;

  const lidlCategory = item.keyfacts?.wonCategoryPrimary?.split("/").pop();

  return {
    chain: "lidl",
    chainProductId: String(item.productId),
    title: item.fullTitle.trim(),
    brand: item.brand?.name || null,
    imageUrl: item.image || null,
    category: lidlCategory || item.category,
    price,
    regularPrice: regularPrice !== null && regularPrice > price ? regularPrice : null,
    memberOnly: member !== undefined,
    multiBuyText: multiBuy ? `${multiBuy} för ${formatKronor(totalPrice)}` : null,
    multiBuyQuantity: multiBuy,
    packaging,
    unit,
    unitPrice,
    validFrom,
    validUntil,
  };
}
