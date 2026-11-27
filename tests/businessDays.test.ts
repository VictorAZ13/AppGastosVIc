import { describe, expect, it } from "vitest";
import {
  businessDayOnOrAfter,
  businessDayOnOrBefore,
  isBusinessDay,
  lastBusinessDayOfMonth,
  nextBusinessDay,
  previousBusinessDay,
  toHolidaySet,
} from "@/lib/dates/businessDays";
import { addDays, clampedDate, diffDays, isISODate, todayInLima, weekday } from "@/lib/dates/localDate";

const h = toHolidaySet(["2026-12-25", "2026-12-08", "2026-12-09"]);

describe("localDate", () => {
  it("aritmética de fechas", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(diffDays("2026-11-27", "2027-01-01")).toBe(35);
    expect(weekday("2026-11-27")).toBe(5);
    expect(clampedDate(2026, 2, 31)).toBe("2026-02-28");
    expect(clampedDate(2028, 2, 31)).toBe("2028-02-29");
    expect(isISODate("2026-02-29")).toBe(false);
    expect(isISODate("2028-02-29")).toBe(true);
  });

  it("todayInLima usa UTC-5", () => {
    expect(todayInLima(new Date("2026-11-28T04:59:00Z"))).toBe("2026-11-27");
    expect(todayInLima(new Date("2026-11-28T05:00:00Z"))).toBe("2026-11-28");
  });
});

describe("días hábiles", () => {
  it("fines de semana y feriados no son hábiles", () => {
    expect(isBusinessDay("2026-11-27", h)).toBe(true); // viernes
    expect(isBusinessDay("2026-11-28", h)).toBe(false); // sábado
    expect(isBusinessDay("2026-12-25", h)).toBe(false); // feriado viernes
  });

  it("anterior / siguiente", () => {
    expect(previousBusinessDay("2026-11-30", h)).toBe("2026-11-27");
    expect(nextBusinessDay("2026-11-27", h)).toBe("2026-11-30");
    expect(previousBusinessDay("2026-12-10", h)).toBe("2026-12-07"); // salta 8 y 9
    expect(businessDayOnOrBefore("2026-11-27", h)).toBe("2026-11-27");
    expect(businessDayOnOrAfter("2026-12-25", h)).toBe("2026-12-28");
  });

  it("último día hábil del mes", () => {
    expect(lastBusinessDayOfMonth(2026, 10, h)).toBe("2026-10-30"); // 31 es sábado
    expect(lastBusinessDayOfMonth(2026, 11, h)).toBe("2026-11-30");
  });
});
