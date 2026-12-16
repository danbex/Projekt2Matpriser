import type { Unit } from "@/domain/offer";
import { formatKronor } from "@/domain/unit-price";

export { formatKronor };

/** 15920, "kg" → "159,20 kr/kg" */
export function formatUnitPrice(ore: number, unit: Unit): string {
  return `${formatKronor(ore)}/${unit}`;
}

const DAY = new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short", timeZone: "UTC" });

/** "2026-12-14" → "14 dec." */
export function formatDay(date: string): string {
  return DAY.format(new Date(`${date}T00:00:00Z`));
}

const MOMENT = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Stockholm",
});

/** ISO timestamp → "16 dec. 2026 11:00" (Swedish time). */
export function formatMoment(iso: string): string {
  return MOMENT.format(new Date(iso));
}
