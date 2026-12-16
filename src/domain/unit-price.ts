import type { Unit } from "./offer";

/** Kronor as a number (19.9) → öre (1990). */
export function kronorToOre(kronor: number): number {
  return Math.round(kronor * 100);
}

/** Swedish amount text ("159,20", "1 234,5") → öre, or null. */
export function parseSwedishAmount(text: string): number | null {
  const cleaned = text.replace(/[\s\u00a0]/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

/** Öre → "29,90 kr" / "30 kr". */
export function formatKronor(ore: number): string {
  const kronor = Math.floor(ore / 100);
  const rest = ore % 100;
  return rest === 0 ? `${kronor} kr` : `${kronor},${String(rest).padStart(2, "0")} kr`;
}

/** 15920, "kg" → "159,20 kr/kg" */
export function formatUnitPrice(ore: number, unit: Unit): string {
  return `${formatKronor(ore)}/${unit}`;
}

function toUnit(text: string): Unit | null {
  const t = text.toLowerCase();
  if (t === "kg") return "kg";
  if (t === "l") return "l";
  if (t === "st") return "st";
  return null;
}

export type UnitPrice = { unit: Unit; unitPrice: number };

/**
 * Jämförpris text from the chain.
 * - "159,20 kr/kg" → the stated unit price.
 * - "/kg" or "/kg (Ca 600 g)" → weighed goods: the price itself is per unit.
 * Returns null when the text is missing or uses an unknown unit ("1,90 kr/Tvätt").
 */
export function parseStatedUnitPrice(text: string | null | undefined, itemPrice: number): UnitPrice | null {
  if (!text) return null;
  const trimmed = text.trim();
  const weighed = /^\/\s*(kg|l|st)\b/i.exec(trimmed);
  if (weighed) {
    const unit = toUnit(weighed[1]);
    return unit ? { unit, unitPrice: itemPrice } : null;
  }
  const stated = /^([\d\s\u00a0]+(?:,\d+)?)\s*kr\s*\/\s*(\S+)$/i.exec(trimmed);
  if (!stated) return null;
  const unit = toUnit(stated[2]);
  const unitPrice = parseSwedishAmount(stated[1]);
  return unit && unitPrice !== null ? { unit, unitPrice } : null;
}

/** Package size in the unit, e.g. 0.125 kg. */
type PackageSize = { unit: Unit; size: number };

const PACKAGE_UNITS: Record<string, PackageSize> = {
  g: { unit: "kg", size: 0.001 },
  kg: { unit: "kg", size: 1 },
  ml: { unit: "l", size: 0.001 },
  cl: { unit: "l", size: 0.01 },
  dl: { unit: "l", size: 0.1 },
  l: { unit: "l", size: 1 },
  st: { unit: "st", size: 1 },
  "stk.": { unit: "st", size: 1 },
  stk: { unit: "st", size: 1 },
  styck: { unit: "st", size: 1 },
  pack: { unit: "st", size: 1 },
};

/**
 * Package text → package size, or null. Handles "125 g", "1,5 l", "215-220 g"
 * (lower bound), "2-pack", "15 st" and multipacks such as "12x85 g".
 */
export function parsePackaging(text: string | null | undefined): PackageSize | null {
  if (!text) return null;
  const match = /^(?:(\d+)\s*x\s*)?(\d+(?:,\d+)?)(?:\s*-\s*\d+(?:,\d+)?)?\s*-?\s*([a-zA-Z.]+)$/i.exec(
    text.trim(),
  );
  if (!match) return null;
  const per = PACKAGE_UNITS[match[3].toLowerCase()];
  if (!per) return null;
  const packs = match[1] ? Number(match[1]) : 1;
  const count = Number(match[2].replace(",", "."));
  if (!(count > 0) || !(packs > 0)) return null;
  return { unit: per.unit, size: packs * count * per.size };
}

/**
 * Unit price for one item. Prefers the chain's stated jämförpris; otherwise
 * computes it from the package size; otherwise treats the item as one piece.
 * `itemPrice` must already be the per-item price (after multi-buy and Lidl Plus).
 */
export function unitPriceFor(
  itemPrice: number,
  statedText: string | null | undefined,
  packagingText: string | null | undefined,
): UnitPrice {
  const stated = parseStatedUnitPrice(statedText, itemPrice);
  if (stated) return stated;
  const pack = parsePackaging(packagingText);
  if (pack) return { unit: pack.unit, unitPrice: Math.round(itemPrice / pack.size) };
  return { unit: "st", unitPrice: itemPrice };
}
