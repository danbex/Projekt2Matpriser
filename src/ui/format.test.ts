import { describe, expect, it } from "vitest";
import { weekOf } from "@/domain/week";
import { formatLastDay, formatTargetDiff, formatWeekHeading } from "./format";

describe("formatWeekHeading", () => {
  it("shows the week number and its days within one month", () => {
    expect(formatWeekHeading(weekOf(new Date("2026-12-16T10:00:00Z")))).toBe("Vecka 51 · 14–20 dec");
  });

  it("names both months when the week spans two", () => {
    expect(formatWeekHeading(weekOf(new Date("2026-12-30T10:00:00Z")))).toBe("Vecka 53 · 28 dec–3 jan");
  });
});

describe("formatTargetDiff", () => {
  it("says how far below target a good price is", () => {
    expect(formatTargetDiff(4500, 6000)).toBe("25 % under målpris");
  });

  it("says how far above target an over-target price is", () => {
    expect(formatTargetDiff(6720, 6000)).toBe("12 % över målpris");
  });

  it("says the price is at target only when equal", () => {
    expect(formatTargetDiff(6000, 6000)).toBe("på målpris");
  });

  it("never rounds a small difference down to 0 %", () => {
    expect(formatTargetDiff(5980, 6000)).toBe("<1 % under målpris");
    expect(formatTargetDiff(6010, 6000)).toBe("<1 % över målpris");
  });
});

describe("formatLastDay", () => {
  it("names the weekday and date of the last valid day", () => {
    expect(formatLastDay("2026-12-20")).toBe("t.o.m. sön 20 dec");
    expect(formatLastDay("2026-12-16")).toBe("t.o.m. ons 16 dec");
  });
});
