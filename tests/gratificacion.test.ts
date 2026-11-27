import { describe, expect, it } from "vitest";
import { toHolidaySet } from "@/lib/dates/businessDays";
import { completeMonthsInSemester, estimateGratificacion, gratificacionPayDate } from "@/lib/finance/gratificacion";

describe("gratificación", () => {
  it("estimateGratificacion = sueldo × meses/6 × 1.09", () => {
    expect(estimateGratificacion(5000, 6)).toBe(5450);
    expect(estimateGratificacion(5000, 4)).toBe(3633.33);
    expect(estimateGratificacion(3500.5, 3)).toBe(1907.77); // 1907.7725
    expect(estimateGratificacion(5000, 0)).toBe(0);
    expect(estimateGratificacion(5000, 9)).toBe(5450); // tope 6 meses
  });

  it("se paga el 15 o el día hábil anterior", () => {
    const h = toHolidaySet([]);
    expect(gratificacionPayDate(2026, 7, h)).toBe("2026-07-15");
    expect(gratificacionPayDate(2029, 7, h)).toBe("2029-07-13"); // 15/07/2029 es domingo
    expect(gratificacionPayDate(2026, 12, toHolidaySet(["2026-12-15"]))).toBe("2026-12-14");
  });

  it("meses completos del semestre", () => {
    expect(completeMonthsInSemester("2020-05-10", 2026, 7)).toBe(6);
    expect(completeMonthsInSemester("2026-03-01", 2026, 7)).toBe(4); // mar–jun
    expect(completeMonthsInSemester("2026-03-02", 2026, 7)).toBe(3); // abr–jun
    expect(completeMonthsInSemester("2026-09-15", 2026, 12)).toBe(3); // oct–dic
  });
});
