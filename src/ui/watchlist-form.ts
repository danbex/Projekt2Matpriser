import type { Unit } from "@/domain/offer";
import { formatKronor, parseSwedishAmount } from "@/domain/unit-price";
import type { MatchCriteria, WatchlistInput, WatchlistItem } from "@/domain/watchlist";

/** The Bevakning form's fields as text, as typed by the owner. */
export type WatchlistFormValues = {
  name: string;
  searchWords: string;
  excludeWords: string;
  brand: string;
  unit: Unit;
  /** Kronor per unit, e.g. "59,80". */
  targetPrice: string;
};

export type WatchlistFormErrors = Partial<Record<keyof WatchlistFormValues, string>>;

export const UNITS: Unit[] = ["kg", "l", "st"];

export const EMPTY_FORM: WatchlistFormValues = {
  name: "",
  searchWords: "",
  excludeWords: "",
  brand: "",
  unit: "kg",
  targetPrice: "",
};

/** "smör, Bregott ," → ["smör", "Bregott"] */
export function splitWords(text: string): string[] {
  return text
    .split(",")
    .map((w) => w.trim())
    .filter((w) => w !== "");
}

function isUnit(value: string): value is Unit {
  return (UNITS as string[]).includes(value);
}

/** Reads the form's text fields from submitted form data. */
export function formValuesFrom(data: FormData): WatchlistFormValues {
  const text = (key: keyof WatchlistFormValues) => String(data.get(key) ?? "");
  const unit = text("unit");
  return {
    name: text("name"),
    searchWords: text("searchWords"),
    excludeWords: text("excludeWords"),
    brand: text("brand"),
    unit: isUnit(unit) ? unit : "kg",
    targetPrice: text("targetPrice"),
  };
}

/** An item's fields as form text, for editing. */
export function formValuesOf(item: WatchlistItem): WatchlistFormValues {
  return {
    name: item.name,
    searchWords: item.searchWords.join(", "),
    excludeWords: item.excludeWords.join(", "),
    brand: item.brand ?? "",
    unit: item.unit,
    targetPrice: formatKronor(item.targetPrice).replace(" kr", ""),
  };
}

/** Target price text ("59,80", "59,80 kr") → öre, or null when not a positive amount. */
export function parseTargetPrice(text: string): number | null {
  const ore = parseSwedishAmount(text.replace(/\s*kr.*$/i, ""));
  return ore !== null && ore > 0 ? ore : null;
}

/** The fields that decide matches, as typed so far. For the live preview. */
export function matchCriteriaOf(values: WatchlistFormValues): MatchCriteria {
  return {
    searchWords: splitWords(values.searchWords),
    excludeWords: splitWords(values.excludeWords),
    brand: values.brand.trim() || null,
    unit: values.unit,
  };
}

export type ParsedWatchlistForm =
  | { ok: true; input: WatchlistInput }
  | { ok: false; errors: WatchlistFormErrors };

/** Validates the form and converts it to a watchlist item. Error messages are Swedish. */
export function parseWatchlistForm(values: WatchlistFormValues): ParsedWatchlistForm {
  const errors: WatchlistFormErrors = {};
  const name = values.name.trim();
  if (name === "") errors.name = "Ange ett namn.";
  const criteria = matchCriteriaOf(values);
  if (criteria.searchWords.length === 0) errors.searchWords = "Ange minst ett sökord.";
  const targetPrice = parseTargetPrice(values.targetPrice);
  if (targetPrice === null) errors.targetPrice = "Ange målpriset i kronor, t.ex. 59,80.";
  if (!isUnit(values.unit)) errors.unit = "Välj kg, l eller st.";
  if (Object.keys(errors).length > 0 || targetPrice === null) return { ok: false, errors };
  return {
    ok: true,
    input: { name, ...criteria, targetPrice },
  };
}
