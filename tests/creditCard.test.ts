import { describe, expect, it } from "vitest";
import { cardCycle } from "@/lib/finance/creditCard";

describe("ciclo de tarjeta", () => {
  const terms = { closingDay: 20, paymentDay: 5 };

  it("compra antes del corte → paga el 5 del mes siguiente", () => {
    expect(cardCycle("2026-11-10", terms)).toEqual({ closingDate: "2026-11-20", paymentDate: "2026-12-05" });
  });

  it("compra el día del corte entra en ese ciclo", () => {
    expect(cardCycle("2026-11-20", terms)).toEqual({ closingDate: "2026-11-20", paymentDate: "2026-12-05" });
  });

  it("compra después del corte → siguiente ciclo", () => {
    expect(cardCycle("2026-11-21", terms)).toEqual({ closingDate: "2026-12-20", paymentDate: "2027-01-05" });
  });

  it("pago en el mismo mes del corte", () => {
    expect(cardCycle("2026-11-03", { closingDay: 5, paymentDay: 25 })).toEqual({
      closingDate: "2026-11-05",
      paymentDate: "2026-11-25",
    });
  });

  it("corte 31 en febrero usa el último día", () => {
    expect(cardCycle("2027-02-10", { closingDay: 31, paymentDay: 15 })).toEqual({
      closingDate: "2027-02-28",
      paymentDate: "2027-03-15",
    });
  });
});
