import { describe, expect, it } from "vitest";
import { amountOn, occurrenceKey, pendingOccurrences, prepayInstallments } from "@/lib/finance/scheduled";
import type { ScheduledItem } from "@/lib/finance/types";
import { holidays } from "./fixtures";

const salary: ScheduledItem = {
  id: "sueldo",
  kind: "income",
  amountCents: 500000,
  currency: "PEN",
  accountId: "bank",
  rule: { type: "penultimate_business_day" },
  startDate: "2026-01-01",
  amountHistory: [
    { effectiveFrom: "2026-07-01", amountCents: 550000 },
    { effectiveFrom: "2027-01-01", amountCents: 600000 },
  ],
};

const refri: ScheduledItem = {
  id: "refri",
  kind: "expense",
  amountCents: 37938,
  currency: "PEN",
  accountId: "bank",
  rule: { type: "fixed_day", day: 20 },
  startDate: "2026-06-01",
  installments: 12, // jun 2026 → may 2027
};

describe("programados", () => {
  it("monto según historial", () => {
    expect(amountOn(salary, "2026-06-29")).toBe(500000);
    expect(amountOn(salary, "2026-11-27")).toBe(550000);
    expect(amountOn(salary, "2027-01-28")).toBe(600000);
  });

  it("pendientes: vencidos sin confirmar ni omitir", () => {
    const handled = new Set([occurrenceKey("refri", "2026-10-20")]);
    const p = pendingOccurrences([salary, refri], handled, "2026-10-01", "2026-11-27", holidays);
    expect(p.map((x) => `${x.item.id}@${x.date}`)).toEqual([
      "sueldo@2026-10-29", // 30/10 último hábil (31 sábado) → 29/10
      "refri@2026-11-20",
      "sueldo@2026-11-27",
    ]);
    expect(p[2].amountCents).toBe(550000);
    expect(p[1].index).toBe(6);
  });

  it("adelantar cuotas quita las últimas y ajusta el número de cuotas", () => {
    const r = prepayInstallments(refri, "2026-11-27", 2, holidays);
    expect(r.removed.map((o) => o.date)).toEqual(["2027-04-20", "2027-05-20"]);
    expect(r.amountCents).toBe(2 * 37938);
    expect(r.patch).toEqual({ installments: 10 });
    expect(r.remainingAfter).toBe(4); // dic, ene, feb, mar
  });

  it("cancelar el total", () => {
    const r = prepayInstallments(refri, "2026-11-27", "all", holidays);
    expect(r.removed).toHaveLength(6);
    expect(r.amountCents).toBe(6 * 37938);
    expect(r.patch).toEqual({ installments: 6 });
  });

  it("con fecha de fin: mueve la fecha de fin", () => {
    const byEnd: ScheduledItem = { ...refri, installments: null, endDate: "2027-05-20" };
    expect(prepayInstallments(byEnd, "2026-11-27", 2, holidays).patch).toEqual({ endDate: "2027-03-20" });
    expect(prepayInstallments(byEnd, "2026-11-27", "all", holidays).patch).toEqual({ endDate: "2026-11-27" });
  });
});
