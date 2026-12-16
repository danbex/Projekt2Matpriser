/** An ISO week (Monday–Sunday), in Swedish time. */
export type OfferWeek = {
  year: number;
  week: number;
  /** Monday, YYYY-MM-DD. */
  start: string;
  /** Sunday, YYYY-MM-DD. */
  end: string;
};

const SWEDISH_DATE = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Stockholm",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The calendar date in Sweden at the given moment, as YYYY-MM-DD. */
export function swedishDate(moment: Date): string {
  return SWEDISH_DATE.format(moment);
}

const DAY_MS = 24 * 60 * 60 * 1000;

function toUtcDay(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

function fromUtcDay(day: Date): string {
  return day.toISOString().slice(0, 10);
}

/** The ISO week containing the given moment, in Swedish time. */
export function weekOf(moment: Date): OfferWeek {
  const day = toUtcDay(swedishDate(moment));
  const weekday = (day.getUTCDay() + 6) % 7; // Monday = 0
  const monday = new Date(day.getTime() - weekday * DAY_MS);
  const thursday = new Date(monday.getTime() + 3 * DAY_MS);
  const year = thursday.getUTCFullYear();
  const jan1 = Date.UTC(year, 0, 1);
  const week = Math.floor((thursday.getTime() - jan1) / DAY_MS / 7) + 1;
  return {
    year,
    week,
    start: fromUtcDay(monday),
    end: fromUtcDay(new Date(monday.getTime() + 6 * DAY_MS)),
  };
}

/** "2026-W51" */
export function weekKey(week: OfferWeek): string {
  return `${week.year}-W${String(week.week).padStart(2, "0")}`;
}

/** True when the period [from, until] (YYYY-MM-DD) overlaps the week. */
export function overlapsWeek(from: string, until: string, week: OfferWeek): boolean {
  return from <= week.end && until >= week.start;
}
