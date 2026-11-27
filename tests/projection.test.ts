import { describe, expect, it } from "vitest";
import { estimateVariableByCategory, firstDayBelow, project, type ProjectionInput } from "@/lib/finance/projection";
import { occurrenceKey } from "@/lib/finance/scheduled";
import type { ScheduledItem, Transaction } from "@/lib/finance/types";
import { accounts, fx, holidays } from "./fixtures";

const item = (i: Partial<ScheduledItem> & Pick<ScheduledItem, "id" | "kind" | "amountCents" | "rule">): ScheduledItem => ({
  currency: "PEN",
  accountId: "bank",
  startDate: "2026-11-01",
  ...i,
});

const sueldo = item({ id: "sueldo", kind: "income", amountCents: 600000, rule: { type: "penultimate_business_day" } });
const maestria = item({ id: "maestria", kind: "expense", amountCents: 100000, rule: { type: "fixed_day", day: 5 } });
const suscripcion = item({
  id: "subs",
  kind: "expense",
  amountCents: 2185,
  currency: "USD",
  accountId: "visa",
  rule: { type: "fixed_day", day: 15 },
  startDate: "2026-12-01",
});

const baseInput = (over: Partial<ProjectionInput> = {}): ProjectionInput => ({
  openingBalanceCents: 200000,
  openingDate: "2026-11-27",
  transactions: [],
  accounts,
  fx,
  today: "2026-11-27",
  until: "2027-01-31",
  scheduled: [sueldo, maestria, suscripcion],
  handled: new Set(),
  holidays,
  ...over,
});

const day = (r: ReturnType<typeof project>, date: string) => r.days.find((d) => d.date === date)!;

describe("proyección", () => {
  it("sueldo de hoy pendiente se aplica hoy; luego maestría el 5", () => {
    const r = project(baseInput());
    expect(r.currentBalanceCents).toBe(200000);
    expect(day(r, "2026-11-27").balanceCents).toBe(800000);
    expect(day(r, "2026-12-05").fixedExpenseCents).toBe(100000);
    expect(day(r, "2026-12-30").incomeCents).toBe(600000);
    expect(r.days[0].date).toBe("2026-11-27");
    expect(r.days.at(-1)!.date).toBe("2027-01-31");
  });

  it("sin pendientes vencidos si includeOverduePending = false o si ya se confirmó", () => {
    expect(day(project(baseInput({ includeOverduePending: false })), "2026-11-27").balanceCents).toBe(200000);
    const handled = new Set([occurrenceKey("sueldo", "2026-11-27")]);
    expect(day(project(baseInput({ handled })), "2026-11-27").balanceCents).toBe(200000);
  });

  it("suscripción USD en tarjeta: compra 15/12 → corte 20/12 → baja el saldo el 05/01", () => {
    const r = project(baseInput({ scheduled: [suscripcion] }));
    expect(day(r, "2026-12-15").fixedExpenseCents).toBe(0);
    expect(day(r, "2027-01-05").fixedExpenseCents).toBe(8194);
  });

  it("compra confirmada con tarjeta aún no pagada aparece en su fecha de pago", () => {
    const transactions: Transaction[] = [
      { date: "2026-11-27", amountCents: 15000, currency: "PEN", kind: "expense", accountId: "visa" },
    ];
    const r = project(baseInput({ scheduled: [], transactions }));
    expect(r.currentBalanceCents).toBe(200000);
    expect(day(r, "2027-01-05").variableExpenseCents).toBe(15000);
  });

  it("CTS no entra en la proyección", () => {
    const cts = item({ id: "cts", kind: "income", amountCents: 300000, accountId: "cts", rule: { type: "fixed_day", day: 15 } });
    const r = project(baseInput({ scheduled: [cts] }));
    expect(r.days.every((d) => d.incomeCents === 0)).toBe(true);
  });

  it("ingreso esperado: solo en escenario optimista si no se incluye", () => {
    const expectedIncomes = [
      { id: "guitarra", date: "2026-12-15", amountCents: 80000, currency: "PEN" as const, accountId: "bank", includeInProjection: false },
    ];
    const base = project(baseInput({ scheduled: [], expectedIncomes }));
    const opt = project(baseInput({ scheduled: [], expectedIncomes, scenario: "optimistic" }));
    expect(day(base, "2026-12-15").incomeCents).toBe(0);
    expect(day(opt, "2026-12-15").incomeCents).toBe(80000);
    const incl = project(baseInput({ scheduled: [], expectedIncomes: [{ ...expectedIncomes[0], includeInProjection: true }] }));
    expect(day(incl, "2026-12-15").incomeCents).toBe(80000);
  });

  it("gasto variable: en el mes actual solo lo que falta, repartido en los días restantes", () => {
    const transactions: Transaction[] = [
      { date: "2026-11-27", amountCents: 280000, currency: "PEN", kind: "expense", accountId: "cash", categoryId: "comida" },
    ];
    const r = project(
      baseInput({
        scheduled: [],
        transactions,
        openingDate: "2026-11-01",
        openingBalanceCents: 1000000,
        variableEstimates: { comida: 300000 },
      }),
    );
    // falta 200.00 para 28, 29, 30 nov
    expect(["2026-11-28", "2026-11-29", "2026-11-30"].map((d) => day(r, d).variableExpenseCents)).toEqual([6667, 6667, 6666]);
    const dec = r.months.find((m) => m.month === "2026-12")!;
    expect(dec.variableExpenseCents).toBe(300000);
  });

  it("resumen mensual cuadra con la serie diaria", () => {
    const r = project(baseInput({ variableEstimates: { comida: 150000 } }));
    let bal = r.currentBalanceCents;
    for (const m of r.months) {
      bal += m.incomeCents - m.fixedExpenseCents - m.variableExpenseCents;
      expect(m.endBalanceCents).toBe(bal);
    }
    expect(r.months.map((m) => m.month)).toEqual(["2026-11", "2026-12", "2027-01"]);
  });

  it("detecta el primer día bajo el mínimo y el mínimo del periodo", () => {
    const r = project(baseInput({ scheduled: [maestria], openingBalanceCents: 150000 }));
    expect(firstDayBelow(r.days, 100000)?.date).toBe("2026-12-05");
    expect(r.min).toEqual({ date: "2027-01-05", balanceCents: -50000 });
  });
});

describe("estimación de gasto variable", () => {
  it("promedio de los últimos 3 meses completos, excluye programados", () => {
    const t = (date: string, cents: number, categoryId: string | null, scheduledId: string | null = null): Transaction => ({
      date,
      amountCents: cents,
      currency: "PEN",
      kind: "expense",
      accountId: "bank",
      categoryId,
      scheduledId,
    });
    const est = estimateVariableByCategory(
      [
        t("2026-07-15", 90000, "comida"), // julio: fuera de la ventana (ago–oct)
        t("2026-08-15", 0, "comida"),
        t("2026-09-10", 30000, "comida"),
        t("2026-10-10", 30000, "comida"),
        t("2026-11-10", 30000, "comida"), // mes actual: fuera
        t("2026-10-05", 100000, "educacion", "maestria"), // programado: fuera
        t("2026-10-20", 1000, null),
      ],
      accounts,
      fx,
      "2026-11-27",
    );
    expect(est).toEqual({ comida: 20000, __none__: 333 });
  });
});

describe("proyección: consolidado mensual y eventos", () => {
  it("cada mes empieza con el saldo final del anterior; el actual con el saldo de hoy", () => {
    const r = project(baseInput());
    expect(r.months[0].startBalanceCents).toBe(r.currentBalanceCents);
    for (let i = 1; i < r.months.length; i++) {
      expect(r.months[i].startBalanceCents).toBe(r.months[i - 1].endBalanceCents);
    }
    const m = r.months[0];
    expect(m.startBalanceCents + m.incomeCents - m.fixedExpenseCents - m.variableExpenseCents).toBe(m.endBalanceCents);
  });

  it("eventos detallados por programado y fecha", () => {
    const r = project(baseInput());
    const dec = r.events.filter((e) => e.date.startsWith("2026-12"));
    expect(dec.map((e) => `${e.sourceId}@${e.date}:${e.amountCents}`)).toEqual([
      "maestria@2026-12-05:100000",
      "sueldo@2026-12-30:600000",
    ]);
    const jan = r.events.filter((e) => e.date.startsWith("2027-01"));
    expect(jan.find((e) => e.sourceId === "subs")).toMatchObject({ date: "2027-01-05", originalDate: "2026-12-15", bucket: "fixed" });
  });

  it("compras con tarjeta se agrupan por fecha de pago", () => {
    const transactions: Transaction[] = [
      { id: "a", date: "2026-11-27", amountCents: 1000, currency: "PEN", kind: "expense", accountId: "visa" },
      { id: "b", date: "2026-12-10", amountCents: 2000, currency: "PEN", kind: "expense", accountId: "visa" },
    ];
    const r = project(baseInput({ scheduled: [], transactions, until: "2027-01-31" }));
    expect(r.events).toEqual([
      { date: "2027-01-05", originalDate: "2026-11-27", source: "card", sourceId: "visa", bucket: "variable", amountCents: 3000 },
    ]);
  });

  it("vista 'pago a inicios de mes' mueve gastos fijos al día 1 (no las tarjetas ni los ingresos)", () => {
    const refri = item({ id: "refri", kind: "expense", amountCents: 37938, rule: { type: "fixed_day", day: 20 } });
    const r = project(baseInput({ scheduled: [sueldo, refri, suscripcion], fixedExpensesAtMonthStart: true }));
    expect(day(r, "2026-12-01").fixedExpenseCents).toBe(37938);
    expect(day(r, "2026-12-20").fixedExpenseCents).toBe(0);
    expect(day(r, "2026-12-30").incomeCents).toBe(600000);
    expect(day(r, "2027-01-05").fixedExpenseCents).toBe(8194); // tarjeta: fecha de pago
    // la del mes actual (20/11) ya pasó y no se confirmó → hoy
    expect(day(r, "2026-11-27").fixedExpenseCents).toBe(0); // 20/11 es anterior al saldo inicial (27/11)
  });
});

describe("gasto variable del mes actual", () => {
  it("si se empezó a registrar a mitad de mes, solo se proyecta la parte proporcional", () => {
    const r = project(baseInput({ scheduled: [], variableEstimates: { comida: 300000 } }));
    // 27/11: quedan 3 de 30 días → 300000 × 3/30 = 30000 (no 300000)
    expect(r.months[0].variableExpenseCents).toBe(30000);
  });
});
