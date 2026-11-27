import { describe, expect, it } from "vitest";
import { easterSunday, peruNationalHolidays, PERU_HOLIDAYS_SEED } from "@/lib/dates/holidays-pe";

describe("feriados de Perú", () => {
  it("Pascua 2026 y 2027", () => {
    expect(easterSunday(2026)).toBe("2026-04-05");
    expect(easterSunday(2027)).toBe("2027-03-28");
    expect(easterSunday(2024)).toBe("2024-03-31");
    expect(easterSunday(2025)).toBe("2025-04-20");
  });

  it("Semana Santa 2026: jueves 02/04 y viernes 03/04", () => {
    const dates = peruNationalHolidays(2026).map((h) => h.date);
    expect(dates).toContain("2026-04-02");
    expect(dates).toContain("2026-04-03");
  });

  it("Semana Santa 2027: jueves 25/03 y viernes 26/03", () => {
    const dates = peruNationalHolidays(2027).map((h) => h.date);
    expect(dates).toContain("2027-03-25");
    expect(dates).toContain("2027-03-26");
  });

  it("16 feriados por año, ordenados y sin duplicados", () => {
    for (const y of [2026, 2027]) {
      const dates = peruNationalHolidays(y).map((h) => h.date);
      expect(dates).toHaveLength(16);
      expect(new Set(dates).size).toBe(16);
      expect([...dates].sort()).toEqual(dates);
    }
    expect(PERU_HOLIDAYS_SEED).toHaveLength(32);
  });

  it("incluye las fechas fijas pedidas", () => {
    const dates = new Set(peruNationalHolidays(2026).map((h) => h.date.slice(5)));
    for (const md of ["01-01", "05-01", "06-07", "06-29", "07-23", "07-28", "07-29", "08-06", "08-30", "10-08", "11-01", "12-08", "12-09", "12-25"]) {
      expect(dates.has(md)).toBe(true);
    }
  });
});
