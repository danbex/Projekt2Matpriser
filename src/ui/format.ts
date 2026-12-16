import { formatKronor, formatUnitPrice } from "@/domain/unit-price";
import type { OfferWeek } from "@/domain/week";

export { formatKronor, formatUnitPrice };

const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

function dayAndMonth(date: string): { day: number; month: string } {
  const [, month, day] = date.split("-").map(Number);
  return { day, month: MONTHS[month - 1] };
}

/** Offer week → "Vecka 51 · 14–20 dec" (or "Vecka 1 · 29 dec–4 jan" across months). */
export function formatWeekHeading(week: OfferWeek): string {
  const start = dayAndMonth(week.start);
  const end = dayAndMonth(week.end);
  const from = start.month === end.month ? `${start.day}` : `${start.day} ${start.month}`;
  return `Vecka ${week.week} · ${from}–${end.day} ${end.month}`;
}

/** Unit price vs target (öre) → "25 % under målpris", "12 % över målpris" or "på målpris". */
export function formatTargetDiff(unitPrice: number, targetPrice: number): string {
  if (unitPrice === targetPrice) return "på målpris";
  const percent = Math.round((Math.abs(unitPrice - targetPrice) / targetPrice) * 100);
  return `${percent === 0 ? "<1" : percent} % ${unitPrice < targetPrice ? "under" : "över"} målpris`;
}

const WEEKDAYS = ["sön", "mån", "tis", "ons", "tor", "fre", "lör"];

/** Last valid day, YYYY-MM-DD → "t.o.m. sön 20 dec". */
export function formatLastDay(date: string): string {
  const { day, month } = dayAndMonth(date);
  const weekday = WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
  return `t.o.m. ${weekday} ${day} ${month}`;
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
