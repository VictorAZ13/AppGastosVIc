import { describe, expect, it } from "vitest";
import { balanceAt, monthTotals, pendingCardDebt, type BalanceInput } from "@/lib/finance/balance";
import type { Transaction } from "@/lib/finance/types";
import { accounts, fx } from "./fixtures";

const tx = (t: Partial<Transaction> & Pick<Transaction, "date" | "amountCents" | "kind">): Transaction => ({
  currency: "PEN",
  accountId: "bank",
  ...t,
});

const base = (transactions: Transaction[]): BalanceInput => ({
  openingBalanceCents: 500000,
  openingDate: "2026-11-01",
  transactions,
  accounts,
  fx,
});

describe("saldo", () => {
  it("saldo inicial + ingresos − gastos desde la fecha inicial (inclusive)", () => {
    const input = base([
      tx({ date: "2026-10-31", amountCents: 99999, kind: "expense" }), // antes del saldo inicial: ignorado
      tx({ date: "2026-11-01", amountCents: 10000, kind: "expense" }),
      tx({ date: "2026-11-10", amountCents: 50000, kind: "income", accountId: "cash" }),
      tx({ date: "2026-11-20", amountCents: 3000, kind: "expense" }),
    ]);
    expect(balanceAt(input, "2026-11-15")).toBe(540000);
    expect(balanceAt(input, "2026-11-30")).toBe(537000);
  });

  it("ajuste de saldo con signo", () => {
    const input = base([tx({ date: "2026-11-05", amountCents: -1250, kind: "adjustment" })]);
    expect(balanceAt(input, "2026-11-30")).toBe(498750);
  });

  it("USD se convierte a PEN", () => {
    const input = base([tx({ date: "2026-11-05", amountCents: 10000, currency: "USD", kind: "expense" })]);
    expect(balanceAt(input, "2026-11-30")).toBe(500000 - 37500);
  });

  it("compra con tarjeta baja el saldo recién en la fecha de pago del ciclo", () => {
    const input = base([tx({ date: "2026-11-10", amountCents: 20000, kind: "expense", accountId: "visa" })]);
    expect(balanceAt(input, "2026-11-30")).toBe(500000);
    expect(pendingCardDebt(input, "2026-11-30")).toBe(20000);
    expect(balanceAt(input, "2026-12-04")).toBe(500000);
    expect(balanceAt(input, "2026-12-05")).toBe(480000);
    expect(pendingCardDebt(input, "2026-12-05")).toBe(0);
  });

  it("CTS no suma a la liquidez", () => {
    const input = base([tx({ date: "2026-11-15", amountCents: 300000, kind: "income", accountId: "cts" })]);
    expect(balanceAt(input, "2026-11-30")).toBe(500000);
  });

  it("totales del mes por fecha de compra (sin ajustes ni CTS)", () => {
    const list = [
      tx({ date: "2026-11-10", amountCents: 20000, kind: "expense", accountId: "visa" }),
      tx({ date: "2026-11-12", amountCents: 5000, kind: "expense" }),
      tx({ date: "2026-11-27", amountCents: 600000, kind: "income" }),
      tx({ date: "2026-11-15", amountCents: 300000, kind: "income", accountId: "cts" }),
      tx({ date: "2026-11-16", amountCents: -100, kind: "adjustment" }),
      tx({ date: "2026-12-01", amountCents: 1, kind: "expense" }),
    ];
    expect(monthTotals(list, accounts, fx, "2026-11")).toEqual({ incomeCents: 600000, expenseCents: 25000 });
  });
});
