import type { Unit } from "../domain/offer";
import { formatKronor } from "../domain/unit-price";
import type { ReportEntry, WeeklyReport } from "./service";

function unitPrice(ore: number, unit: Unit): string {
  return `${formatKronor(ore)}/${unit}`;
}

function entryLine({ item, offers }: ReportEntry): string {
  const [best, ...others] = offers;
  let line = `  ${item.name}: ${best.title}${best.memberOnly ? " ⭐" : ""} ${unitPrice(best.unitPrice, best.unit)}`;
  line += ` (målpris ${unitPrice(item.targetPrice, item.unit)})`;
  if (others.length > 0) line += ` +${others.length} till`;
  return line;
}

/** The weekly report as Swedish terminal text, ending `npm run fetch`. */
export function weeklyReportText(report: WeeklyReport): string {
  const { week, goodPrice, overTarget, notOnOffer } = report;
  if (goodPrice.length + overTarget.length + notOnOffer.length === 0) {
    return `Vecka ${week.week}: Du har inga bevakningar ännu. Lägg till dem på sidan Bevakningar.`;
  }
  const onOffer = goodPrice.length + overTarget.length;
  const lines = [`Vecka ${week.week}: ${onOffer} av dina varor på erbjudande, ${goodPrice.length} under målpris 🔥`, ""];
  if (goodPrice.length > 0) lines.push("Bra pris 🔥", ...goodPrice.map(entryLine));
  if (overTarget.length > 0) lines.push("På erbjudande, men över målpris", ...overTarget.map(entryLine));
  if (notOnOffer.length > 0) lines.push("Inte på erbjudande denna vecka", ...notOnOffer.map((item) => `  ${item.name}`));
  return lines.join("\n");
}
