import type { Holidays } from "@/lib/dates/businessDays";
import {
  addDays,
  addMonthsYM,
  daysInMonth,
  eachDay,
  lastDayOfMonth,
  maxDate,
  minDate,
  monthKey,
  parts,
  ymd,
  type ISODate,
} from "@/lib/dates/localDate";
import { occurrencesBetween } from "@/lib/dates/recurrence";
import { balanceAt, liquidityDate, liquidityEffects, type AccountLookup, type BalanceInput } from "./balance";
import { splitEvenly, toPEN, type Cents, type FxRates } from "./money";
import { amountOn, occurrenceKey } from "./scheduled";
import { UNCATEGORIZED, type ExpectedIncome, type ScheduledItem, type Transaction } from "./types";

export type Scenario = "base" | "optimistic";

export interface ProjectionInput extends BalanceInput {
  today: ISODate;
  /** Último día proyectado (inclusive). */
  until: ISODate;
  scheduled: readonly ScheduledItem[];
  /** occurrenceKey de ocurrencias ya confirmadas u omitidas. */
  handled: ReadonlySet<string>;
  holidays: Holidays;
  /** Gasto variable mensual estimado por categoría (PEN, céntimos). */
  variableEstimates?: Readonly<Record<string, Cents>>;
  expectedIncomes?: readonly ExpectedIncome[];
  /** "optimistic" incluye ingresos esperados aunque tengan apagado "incluir en proyección". */
  scenario?: Scenario;
  /** Programados vencidos sin confirmar se aplican hoy (default true). */
  includeOverduePending?: boolean;
}

export interface ProjectionDay {
  date: ISODate;
  incomeCents: Cents;
  fixedExpenseCents: Cents;
  variableExpenseCents: Cents;
  /** Saldo al cierre del día. */
  balanceCents: Cents;
}

export interface ProjectionMonth {
  month: string;
  incomeCents: Cents;
  fixedExpenseCents: Cents;
  variableExpenseCents: Cents;
  endBalanceCents: Cents;
}

export interface ProjectionResult {
  /** Saldo real al cierre de hoy (solo movimientos confirmados). */
  currentBalanceCents: Cents;
  /** Desde hoy hasta `until`. El día de hoy incluye pendientes vencidos. */
  days: ProjectionDay[];
  months: ProjectionMonth[];
  min: { date: ISODate; balanceCents: Cents };
}

type Bucket = { income: Cents; fixed: Cents; variable: Cents };

/** Es "variable" un gasto que no viene de un programado. */
const isVariableExpense = (tx: Transaction) => tx.kind === "expense" && !tx.scheduledId;

/**
 * Promedio mensual de gasto variable por categoría en los `months` meses completos anteriores
 * al mes de `today` (por fecha de compra, en PEN; excluye CTS).
 */
export function estimateVariableByCategory(
  transactions: readonly Transaction[],
  accounts: AccountLookup,
  fx: FxRates,
  today: ISODate,
  months = 3,
): Record<string, Cents> {
  const { year, month } = parts(today);
  const end = addMonthsYM(year, month, -1);
  const start = addMonthsYM(year, month, -months);
  const from = ymd(start.year, start.month, 1);
  const to = lastDayOfMonth(end.year, end.month);
  const totals: Record<string, Cents> = {};
  for (const tx of transactions) {
    if (!isVariableExpense(tx) || tx.date < from || tx.date > to) continue;
    if (accounts.get(tx.accountId)?.type === "cts") continue;
    const key = tx.categoryId ?? UNCATEGORIZED;
    totals[key] = (totals[key] ?? 0) + toPEN(tx.amountCents, tx.currency, fx);
  }
  for (const k of Object.keys(totals)) totals[k] = Math.round(totals[k] / months);
  return totals;
}

export function project(input: ProjectionInput): ProjectionResult {
  const { today, until, fx, accounts, holidays: h } = input;
  const includeOverdue = input.includeOverduePending ?? true;
  const buckets = new Map<ISODate, Bucket>();
  const add = (date: ISODate, field: keyof Bucket, cents: Cents) => {
    if (date < today || date > until || cents === 0) return;
    const b = buckets.get(date) ?? { income: 0, fixed: 0, variable: 0 };
    b[field] += cents;
    buckets.set(date, b);
  };

  // 1. Movimientos confirmados que aún no afectaron la liquidez (compras con tarjeta, fechas futuras).
  for (const { tx, date, amount } of liquidityEffects(input)) {
    if (date <= today) continue;
    if (amount >= 0) add(date, "income", amount);
    else add(date, tx.scheduledId ? "fixed" : "variable", -amount);
  }

  // 2. Ocurrencias de programados no confirmadas ni omitidas.
  for (const item of input.scheduled) {
    const account = accounts.get(item.accountId);
    if (account?.type === "cts") continue;
    for (const o of occurrencesBetween(item, input.openingDate, until, h)) {
      if (input.handled.has(occurrenceKey(item.id, o.date))) continue;
      if (o.date <= today && !includeOverdue) continue;
      const eff = liquidityDate(o.date, account);
      if (eff === null) continue;
      const pen = toPEN(amountOn(item, o.date), item.currency, fx);
      add(maxDate(eff, today), item.kind === "income" ? "income" : "fixed", pen);
    }
  }

  // 3. Ingresos excepcionales esperados.
  const optimistic = input.scenario === "optimistic";
  for (const e of input.expectedIncomes ?? []) {
    if (!e.includeInProjection && !optimistic) continue;
    const eff = liquidityDate(e.date, accounts.get(e.accountId));
    if (eff === null) continue;
    add(maxDate(eff, today), "income", toPEN(e.amountCents, e.currency, fx));
  }

  // 4. Gasto variable estimado, repartido por día. En el mes actual solo lo que falta gastar.
  const estimates = input.variableEstimates ?? {};
  const spentThisMonth: Record<string, Cents> = {};
  const currentMonth = monthKey(today);
  for (const tx of input.transactions) {
    if (!isVariableExpense(tx) || monthKey(tx.date) !== currentMonth || tx.date > today) continue;
    if (accounts.get(tx.accountId)?.type === "cts") continue;
    const key = tx.categoryId ?? UNCATEGORIZED;
    spentThisMonth[key] = (spentThisMonth[key] ?? 0) + toPEN(tx.amountCents, tx.currency, fx);
  }
  const monthlyTotal = (spent: Record<string, Cents> | null) =>
    Object.entries(estimates).reduce((s, [k, est]) => s + Math.max(0, est - (spent?.[k] ?? 0)), 0);

  const t = parts(today);
  for (let i = 0; ; i++) {
    const { year, month } = addMonthsYM(t.year, t.month, i);
    const first = ymd(year, month, 1);
    if (first > until) break;
    const last = lastDayOfMonth(year, month);
    if (i === 0) {
      // Resto del mes actual: desde mañana hasta fin de mes.
      const from = addDays(today, 1);
      if (from > last) continue;
      const shares = splitEvenly(monthlyTotal(spentThisMonth), daysInMonth(year, month) - parts(today).day);
      let j = 0;
      for (const d of eachDay(from, last)) add(d, "variable", shares[j++]);
    } else {
      const shares = splitEvenly(monthlyTotal(null), daysInMonth(year, month));
      let j = 0;
      for (const d of eachDay(first, minDate(last, until))) add(d, "variable", shares[j++]);
    }
  }

  // Serie diaria.
  const currentBalanceCents = balanceAt(input, today);
  let balance = currentBalanceCents;
  const days: ProjectionDay[] = [];
  for (const date of eachDay(today, until)) {
    const b = buckets.get(date) ?? { income: 0, fixed: 0, variable: 0 };
    balance += b.income - b.fixed - b.variable;
    days.push({
      date,
      incomeCents: b.income,
      fixedExpenseCents: b.fixed,
      variableExpenseCents: b.variable,
      balanceCents: balance,
    });
  }

  const months: ProjectionMonth[] = [];
  for (const d of days) {
    const key = monthKey(d.date);
    let m = months[months.length - 1];
    if (!m || m.month !== key) {
      m = { month: key, incomeCents: 0, fixedExpenseCents: 0, variableExpenseCents: 0, endBalanceCents: 0 };
      months.push(m);
    }
    m.incomeCents += d.incomeCents;
    m.fixedExpenseCents += d.fixedExpenseCents;
    m.variableExpenseCents += d.variableExpenseCents;
    m.endBalanceCents = d.balanceCents;
  }

  const minDay = days.reduce((a, b) => (b.balanceCents < a.balanceCents ? b : a), days[0]);
  return {
    currentBalanceCents,
    days,
    months,
    min: minDay
      ? { date: minDay.date, balanceCents: minDay.balanceCents }
      : { date: today, balanceCents: currentBalanceCents },
  };
}

/** Primer día cuyo saldo de cierre queda por debajo del mínimo configurado. */
export function firstDayBelow(days: readonly ProjectionDay[], thresholdCents: Cents): ProjectionDay | null {
  return days.find((d) => d.balanceCents < thresholdCents) ?? null;
}
