import type { Unit } from "./offer";

/** What the owner enters for a watchlist item (Bevakning). Target price is öre per unit. */
export type WatchlistInput = {
  name: string;
  searchWords: string[];
  excludeWords: string[];
  brand: string | null;
  unit: Unit;
  targetPrice: number;
};

export type WatchlistItem = WatchlistInput & { id: number; createdAt: string };

const SWEDISH = new Intl.Collator("sv-SE", { sensitivity: "base" });

/** Sorts by name in Swedish alphabetical order (å, ä, ö last). */
export function byName<T extends { name: string }>(a: T, b: T): number {
  return SWEDISH.compare(a.name, b.name);
}

/** The fields of a watchlist item that decide which offers match it. */
export type MatchCriteria = Pick<WatchlistInput, "searchWords" | "excludeWords" | "brand" | "unit">;

/** Lower case in Swedish, with å/ä/ö in one canonical form however they were typed. */
function normalize(text: string): string {
  return text.normalize("NFC").toLocaleLowerCase("sv-SE").trim();
}

/** True when the offer is a Match for the item (see GLOSSARY.md). */
export function matches(offer: { title: string; brand: string | null; unit: Unit }, criteria: MatchCriteria): boolean {
  const title = normalize(offer.title);
  const contains = (word: string) => {
    const w = normalize(word);
    return w !== "" && title.includes(w);
  };
  if (offer.unit !== criteria.unit) return false;
  const brand = normalize(criteria.brand ?? "");
  if (brand !== "" && normalize(offer.brand ?? "") !== brand) return false;
  return criteria.searchWords.some(contains) && !criteria.excludeWords.some(contains);
}

/** Cheapest unit price first; ties in Swedish title order. */
export function cheapestFirst<T extends { unitPrice: number; title: string }>(a: T, b: T): number {
  return a.unitPrice - b.unitPrice || SWEDISH.compare(a.title, b.title);
}
