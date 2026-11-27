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
  /**
   * Vista "pago a inicios de mes": los gastos programados en efectivo/banco se aplican el día 1
   * de su mes (o hoy, si ya pasó). Las tarjetas mantienen su fecha de pago.
   */
  fixedExpensesAtMonthStart?: boolean;
}

export type ProjectionEventSource = "scheduled" | "expected" | "card" | "confirmed";

/** Un ingreso o gasto puntual de la proyección (no incluye el gasto variable estimado). */
export interface ProjectionEvent {
  /** Fecha en que afecta el saldo. */
  date: ISODate;
  /** Fecha original (ocurrencia, fecha esperada o compra). */
  originalDate: ISODate;
  source: ProjectionEventSource;
  /** id del programado / ingreso esperado / cuenta (tarjeta) / movimiento. */
  sourceId: string;
  bucket: "income" | "fixed" | "variable";
  /** Positivo (la dirección la da `bucket`). */
  amountCents: Cents;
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
  /** Saldo antes del primer día proyectado del mes (para el mes actual: saldo real de hoy). */
  startBalanceCents: Cents;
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
  events: ProjectionEvent[];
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
  const events: ProjectionEvent[] = [];
  const add = (date: ISODate, field: keyof Bucket, cents: Cents) => {
    if (date < today || date > until || cents === 0) return false;
    const b = buckets.get(date) ?? { income: 0, fixed: 0, variable: 0 };
    b[field] += cents;
    buckets.set(date, b);
    return true;
  };
  const addEvent = (e: ProjectionEvent) => {
    if (add(e.date, e.bucket, e.amountCents)) events.push(e);
  };

  // 1. Movimientos confirmados que aún no afectaron la liquidez (compras con tarjeta, fechas futuras).
  //    Las compras con tarjeta se agrupan por tarjeta y fecha de pago.
  const cardGroups = new Map<string, ProjectionEvent>();
  for (const { tx, date, amount } of liquidityEffects(input)) {
    if (date <= today) continue;
    const bucket = amount >= 0 ? "income" : tx.scheduledId ? "fixed" : "variable";
    const isCard = accounts.get(tx.accountId)?.type === "credit_card";
    if (isCard) {
      const key = `${tx.accountId}|${date}|${bucket}`;
      const g = cardGroups.get(key) ?? {
        date,
        originalDate: tx.date,
        source: "card" as const,
        sourceId: tx.accountId,
        bucket,
        amountCents: 0,
      };
      g.amountCents += Math.abs(amount);
      if (tx.date < g.originalDate) g.originalDate = tx.date;
      cardGroups.set(key, g);
    } else {
      addEvent({ date, originalDate: tx.date, source: "confirmed", sourceId: tx.id ?? "", bucket, amountCents: Math.abs(amount) });
    }
  }
  for (const g of cardGroups.values()) addEvent(g);

  // 2. Ocurrencias de programados no confirmadas ni omitidas.
  for (const item of input.scheduled) {
    const account = accounts.get(item.accountId);
    if (account?.type === "cts") continue;
    for (const o of occurrencesBetween(item, input.openingDate, until, h)) {
      if (input.handled.has(occurrenceKey(item.id, o.date))) continue;
      if (o.date <= today && !includeOverdue) continue;
      let eff = liquidityDate(o.date, account);
      if (eff === null) continue;
      if (input.fixedExpensesAtMonthStart && item.kind === "expense" && account?.type !== "credit_card") {
        eff = `${monthKey(o.date)}-01`;
      }
      addEvent({
        date: maxDate(eff, today),
        originalDate: o.date,
        source: "scheduled",
        sourceId: item.id,
        bucket: item.kind === "income" ? "income" : "fixed",
        amountCents: toPEN(amountOn(item, o.date), item.currency, fx),
      });
    }
  }

  // 3. Ingresos excepcionales esperados.
  const optimistic = input.scenario === "optimistic";
  for (const e of input.expectedIncomes ?? []) {
    if (!e.includeInProjection && !optimistic) continue;
    const eff = liquidityDate(e.date, accounts.get(e.accountId));
    if (eff === null) continue;
    addEvent({
      date: maxDate(eff, today),
      originalDate: e.date,
      source: "expected",
      sourceId: e.id,
      bucket: "income",
      amountCents: toPEN(e.amountCents, e.currency, fx),
    });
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
  const monthlyTotal = (spent: Record<string, Cents> | null, fractionLeft = 1) =>
    Object.entries(estimates).reduce((s, [k, est]) => {
      // Mes actual: lo que falta para llegar al estimado, pero nunca más que la parte proporcional
      // a los días que quedan (si empezaste a registrar a mitad de mes no se proyecta el mes entero).
      const left = Math.max(0, est - (spent?.[k] ?? 0));
      return s + Math.min(left, Math.round(est * fractionLeft));
    }, 0);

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
      const daysLeft = daysInMonth(year, month) - parts(today).day;
      const shares = splitEvenly(monthlyTotal(spentThisMonth, daysLeft / daysInMonth(year, month)), daysLeft);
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
      const start = m ? m.endBalanceCents : currentBalanceCents;
      m = { month: key, startBalanceCents: start, incomeCents: 0, fixedExpenseCents: 0, variableExpenseCents: 0, endBalanceCents: start };
      months.push(m);
    }
    m.incomeCents += d.incomeCents;
    m.fixedExpenseCents += d.fixedExpenseCents;
    m.variableExpenseCents += d.variableExpenseCents;
    m.endBalanceCents = d.balanceCents;
  }

  const minDay = days.reduce((a, b) => (b.balanceCents < a.balanceCents ? b : a), days[0]);
  events.sort((a, b) => a.date.localeCompare(b.date) || a.originalDate.localeCompare(b.originalDate));
  return {
    currentBalanceCents,
    days,
    months,
    events,
    min: minDay
      ? { date: minDay.date, balanceCents: minDay.balanceCents }
      : { date: today, balanceCents: currentBalanceCents },
  };
}

/** Primer día cuyo saldo de cierre queda por debajo del mínimo configurado. */
export function firstDayBelow(days: readonly ProjectionDay[], thresholdCents: Cents): ProjectionDay | null {
  return days.find((d) => d.balanceCents < thresholdCents) ?? null;
}
