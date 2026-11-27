import { monthKey, type ISODate } from "@/lib/dates/localDate";
import { cardCycle } from "./creditCard";
import { toPEN, type Cents, type FxRates } from "./money";
import type { Account, Transaction } from "./types";

export type AccountLookup = ReadonlyMap<string, Account>;

export function accountMap(accounts: Iterable<Account>): AccountLookup {
  return new Map([...accounts].map((a) => [a.id, a]));
}

/** Efecto con signo en PEN: + ingreso, − gasto, ajuste con su propio signo. */
export function signedPEN(tx: Pick<Transaction, "amountCents" | "currency" | "kind">, fx: FxRates): Cents {
  const pen = toPEN(tx.amountCents, tx.currency, fx);
  return tx.kind === "expense" ? -pen : pen;
}

/**
 * Fecha en que el movimiento afecta el saldo disponible:
 * - efectivo/banco: la fecha del movimiento
 * - tarjeta: la fecha de pago del ciclo en que cae la compra
 * - CTS: null (no afecta la liquidez)
 * Cuenta desconocida → se trata como líquida.
 */
export function liquidityDate(date: ISODate, account: Account | undefined): ISODate | null {
  if (!account) return date;
  if (account.type === "cts") return null;
  if (account.type === "credit_card") {
    if (!account.closingDay || !account.paymentDay) return date;
    return cardCycle(date, { closingDay: account.closingDay, paymentDay: account.paymentDay }).paymentDate;
  }
  return date;
}

export interface BalanceInput {
  /** Saldo al INICIO del día openingDate (los movimientos de ese día sí cuentan). */
  openingBalanceCents: Cents;
  openingDate: ISODate;
  transactions: readonly Transaction[];
  accounts: AccountLookup;
  fx: FxRates;
}

/** Movimientos que cuentan para el saldo (fecha >= openingDate y que afectan liquidez). */
export function* liquidityEffects(input: BalanceInput) {
  for (const tx of input.transactions) {
    if (tx.date < input.openingDate) continue;
    const date = liquidityDate(tx.date, input.accounts.get(tx.accountId));
    if (date === null) continue;
    yield { tx, date, amount: signedPEN(tx, input.fx) };
  }
}

/** Saldo disponible al cierre del día `asOf`. */
export function balanceAt(input: BalanceInput, asOf: ISODate): Cents {
  let total = input.openingBalanceCents;
  for (const e of liquidityEffects(input)) if (e.date <= asOf) total += e.amount;
  return total;
}

/** Monto que se debe en tarjetas por compras hechas hasta `asOf` y aún no pagadas (positivo = deuda). */
export function pendingCardDebt(input: BalanceInput, asOf: ISODate): Cents {
  let total = 0;
  for (const e of liquidityEffects(input)) {
    if (e.tx.date <= asOf && e.date > asOf) total -= e.amount;
  }
  return total;
}

export interface MonthTotals {
  incomeCents: Cents;
  expenseCents: Cents;
}

/**
 * Ingresos y gastos de un mes (`yyyy-MM`) por fecha del movimiento (incluye compras con tarjeta
 * el día de la compra). Excluye ajustes y cuentas CTS.
 */
export function monthTotals(
  transactions: readonly Transaction[],
  accounts: AccountLookup,
  fx: FxRates,
  month: string,
): MonthTotals {
  const out: MonthTotals = { incomeCents: 0, expenseCents: 0 };
  for (const tx of transactions) {
    if (tx.kind === "adjustment" || monthKey(tx.date) !== month) continue;
    if (accounts.get(tx.accountId)?.type === "cts") continue;
    const pen = toPEN(tx.amountCents, tx.currency, fx);
    if (tx.kind === "income") out.incomeCents += pen;
    else out.expenseCents += pen;
  }
  return out;
}
