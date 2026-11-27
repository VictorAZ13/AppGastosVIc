import { describe, expect, it } from "vitest";
import { getPayday, getPaydayISO } from "@/lib/dates/payday";
import { PERU_HOLIDAYS_SEED } from "@/lib/dates/holidays-pe";
import { fromUTCDate } from "@/lib/dates/localDate";

const holidays = PERU_HOLIDAYS_SEED.map((h) => h.date);

describe("getPayday (día hábil anterior al último día hábil del mes)", () => {
  it("Nov 2026: último hábil lun 30/11 → pago vie 27/11/2026", () => {
    expect(fromUTCDate(getPayday(2026, 11, holidays))).toBe("2026-11-27");
  });

  it("Dic 2026: último hábil jue 31/12 → pago mié 30/12/2026", () => {
    expect(fromUTCDate(getPayday(2026, 12, holidays))).toBe("2026-12-30");
  });

  it("Ene 2027: 31/01 es domingo, último hábil vie 29/01 → pago jue 28/01/2027", () => {
    expect(fromUTCDate(getPayday(2027, 1, holidays))).toBe("2027-01-28");
  });

  it("Jun 2026: feriado lun 29/06 (San Pedro y San Pablo) empuja el pago al vie 26/06/2026", () => {
    expect(getPaydayISO(2026, 6, holidays)).toBe("2026-06-26");
    // sin el feriado sería el lunes 29
    expect(getPaydayISO(2026, 6, [])).toBe("2026-06-29");
  });

  it("Jul 2027: 28 y 29/07 (Fiestas Patrias) empujan el pago al mar 27/07/2027", () => {
    expect(getPaydayISO(2027, 7, holidays)).toBe("2027-07-27");
  });

  it("feriado en el último día hábil también se salta", () => {
    // Nov 2026 con feriado ficticio el lunes 30: último hábil vie 27 → pago jue 26
    expect(getPaydayISO(2026, 11, ["2026-11-30"])).toBe("2026-11-26");
  });

  it("devuelve un Date a las 00:00 UTC", () => {
    expect(getPayday(2026, 11, holidays).toISOString()).toBe("2026-11-27T00:00:00.000Z");
  });
});
