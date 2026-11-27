import { describe, expect, it } from "vitest";
import { toHolidaySet } from "@/lib/dates/businessDays";
import { PERU_HOLIDAYS_SEED } from "@/lib/dates/holidays-pe";
import {
  allOccurrences,
  nextOccurrences,
  occurrencesBetween,
  recurrenceRuleSchema,
  type Schedule,
} from "@/lib/dates/recurrence";

const h = toHolidaySet(PERU_HOLIDAYS_SEED.map((x) => x.date));
const dates = (s: Schedule, from: string, n: number) => nextOccurrences(s, from, n, h).map((o) => o.date);

describe("motor de recurrencias", () => {
  it("fixed_day usa el último día si el mes no tiene ese día", () => {
    const s: Schedule = { rule: { type: "fixed_day", day: 31 }, startDate: "2026-01-01" };
    expect(dates(s, "2026-01-01", 4)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
  });

  it("fixed_day con ajuste al día hábil anterior", () => {
    // 1/11/2026 es domingo y feriado → viernes 30/10
    const s: Schedule = { rule: { type: "fixed_day", day: 1, adjust: "previous" }, startDate: "2026-10-15" };
    expect(dates(s, "2026-10-15", 2)).toEqual(["2026-10-30", "2026-12-01"]);
  });

  it("penultimate_business_day = día de pago del sueldo", () => {
    const s: Schedule = { rule: { type: "penultimate_business_day" }, startDate: "2026-11-01" };
    expect(dates(s, "2026-11-01", 3)).toEqual(["2026-11-27", "2026-12-30", "2027-01-28"]);
  });

  it("last_business_day", () => {
    const s: Schedule = { rule: { type: "last_business_day" }, startDate: "2026-10-01" };
    expect(dates(s, "2026-10-01", 3)).toEqual(["2026-10-30", "2026-11-30", "2026-12-31"]);
  });

  it("weekly", () => {
    const s: Schedule = { rule: { type: "weekly", weekday: 1 }, startDate: "2026-11-27" };
    expect(dates(s, "2026-11-27", 3)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14"]);
  });

  it("yearly: gratificaciones el 15 o día hábil anterior", () => {
    const jul: Schedule = { rule: { type: "yearly", month: 7, day: 15, adjust: "previous" }, startDate: "2026-01-01" };
    const dic: Schedule = { rule: { type: "yearly", month: 12, day: 15, adjust: "previous" }, startDate: "2026-01-01" };
    expect(dates(jul, "2026-01-01", 2)).toEqual(["2026-07-15", "2027-07-15"]);
    expect(dates(dic, "2026-01-01", 2)).toEqual(["2026-12-15", "2027-12-15"]);
    // 15/08/2027 es domingo → viernes 13
    const ago: Schedule = { rule: { type: "yearly", month: 8, day: 15, adjust: "previous" }, startDate: "2027-01-01" };
    expect(dates(ago, "2027-01-01", 1)).toEqual(["2027-08-13"]);
  });

  it("no genera ocurrencias antes de startDate", () => {
    const s: Schedule = { rule: { type: "fixed_day", day: 5 }, startDate: "2026-11-10" };
    expect(dates(s, "2026-01-01", 1)).toEqual(["2026-12-05"]);
  });

  it("cuotas: termina después de N ocurrencias y numera desde 1", () => {
    const s: Schedule = { rule: { type: "fixed_day", day: 10 }, startDate: "2026-09-01", installments: 4 };
    expect(allOccurrences(s, h)).toEqual([
      { date: "2026-09-10", index: 1 },
      { date: "2026-10-10", index: 2 },
      { date: "2026-11-10", index: 3 },
      { date: "2026-12-10", index: 4 },
    ]);
    expect(nextOccurrences(s, "2026-11-27", 12, h)).toEqual([{ date: "2026-12-10", index: 4 }]);
  });

  it("fecha de fin inclusiva", () => {
    const s: Schedule = { rule: { type: "fixed_day", day: 15 }, startDate: "2026-11-01", endDate: "2027-02-15" };
    expect(allOccurrences(s, h).map((o) => o.date)).toEqual(["2026-11-15", "2026-12-15", "2027-01-15", "2027-02-15"]);
  });

  it("occurrencesBetween filtra por ventana inclusiva", () => {
    const s: Schedule = { rule: { type: "fixed_day", day: 1 }, startDate: "2026-01-01" };
    expect(occurrencesBetween(s, "2026-03-01", "2026-05-01", h).map((o) => o.date)).toEqual([
      "2026-03-01",
      "2026-04-01",
      "2026-05-01",
    ]);
  });

  it("allOccurrences exige un fin", () => {
    expect(() => allOccurrences({ rule: { type: "last_business_day" }, startDate: "2026-01-01" }, h)).toThrow();
  });

  it("valida reglas con zod (para el jsonb de la BD)", () => {
    expect(recurrenceRuleSchema.safeParse({ type: "fixed_day", day: 32 }).success).toBe(false);
    expect(recurrenceRuleSchema.safeParse({ type: "weekly", weekday: 3 }).success).toBe(true);
    expect(recurrenceRuleSchema.safeParse({ type: "monthly" }).success).toBe(false);
  });
});
