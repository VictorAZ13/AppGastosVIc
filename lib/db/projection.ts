import "server-only";
import { addDays, addMonthsYM, lastDayOfMonth, minDate, parts, todayInLima, ymd } from "@/lib/dates/localDate";
import { nextOccurrences } from "@/lib/dates/recurrence";
import { accountMap } from "@/lib/finance/balance";
import { toCents, type Cents, type FxRates } from "@/lib/finance/money";
import { estimateVariableByCategory, project, type ProjectionResult, type Scenario } from "@/lib/finance/projection";
import { amountOn } from "@/lib/finance/scheduled";
import { UNCATEGORIZED, type Transaction } from "@/lib/finance/types";
import { toAccount, toFx, toTransaction } from "./mappers";
import { getSettings, listAccounts, listCategories, listTransactionsSince } from "./queries";
import { getHandledOccurrences, getHolidays, listExpectedIncomes, listScheduled, toExpectedIncome, toScheduledItem } from "./scheduled";
import type { AccountRow, CategoryRow, ExpectedIncomeRow, ScheduledRow, SettingsRow } from "./types";

export interface ProjectionOptions {
  months: number;
  scenario?: Scenario;
  fixedExpensesAtMonthStart?: boolean;
}

export interface VariableEstimate {
  categoryId: string;
  averageCents: Cents;
  overrideCents: Cents | null;
  /** Lo que usa la proyección. */
  effectiveCents: Cents;
}

export interface ProjectionData {
  today: string;
  settings: SettingsRow;
  result: ProjectionResult;
  accounts: AccountRow[];
  categories: CategoryRow[];
  scheduled: ScheduledRow[];
  expected: ExpectedIncomeRow[];
  variables: VariableEstimate[];
  minBalanceCents: Cents;
  transactions: Transaction[];
  fx: FxRates;
  nextIncome: { description: string; date: string; amountCents: Cents; currency: "PEN" | "USD" } | null;
}

export async function loadProjection(opts: ProjectionOptions): Promise<ProjectionData | null> {
  const settings = await getSettings();
  if (!settings) return null;
  const today = todayInLima();
  const t = parts(today);
  const end = addMonthsYM(t.year, t.month, Math.max(1, opts.months) - 1);
  const until = lastDayOfMonth(end.year, end.month);
  const threeAgo = addMonthsYM(t.year, t.month, -3);
  const since = minDate(settings.opening_date, ymd(threeAgo.year, threeAgo.month, 1));

  const [accountRows, categories, txRows, scheduled, handled, holidays, expected] = await Promise.all([
    listAccounts(true),
    listCategories("expense", true),
    listTransactionsSince(since),
    listScheduled(),
    getHandledOccurrences(),
    getHolidays(),
    listExpectedIncomes("expected"),
  ]);

  const accounts = accountMap(accountRows.map(toAccount));
  const transactions = txRows.map(toTransaction);
  const fx = toFx(settings);
  const items = scheduled.map(toScheduledItem);

  // Gasto variable: promedio de 3 meses por categoría, reemplazado por el valor manual si existe.
  const averages = estimateVariableByCategory(transactions, accounts, fx, today, 3);
  const variables: VariableEstimate[] = [];
  const estimates: Record<string, Cents> = {};
  for (const c of categories) {
    const avg = averages[c.id] ?? 0;
    const override = c.estimate_override != null ? toCents(c.estimate_override) : null;
    const effective = override ?? avg;
    variables.push({ categoryId: c.id, averageCents: avg, overrideCents: override, effectiveCents: effective });
    if (effective > 0 && !c.archived) estimates[c.id] = effective;
  }
  if (averages[UNCATEGORIZED]) {
    estimates[UNCATEGORIZED] = averages[UNCATEGORIZED];
    variables.push({ categoryId: UNCATEGORIZED, averageCents: averages[UNCATEGORIZED], overrideCents: null, effectiveCents: averages[UNCATEGORIZED] });
  }

  const result = project({
    openingBalanceCents: toCents(settings.opening_balance),
    openingDate: settings.opening_date,
    transactions,
    accounts,
    fx,
    today,
    until,
    scheduled: items,
    handled,
    holidays,
    variableEstimates: estimates,
    expectedIncomes: expected.map(toExpectedIncome),
    scenario: opts.scenario,
    fixedExpensesAtMonthStart: opts.fixedExpensesAtMonthStart,
  });

  // Próximo ingreso programado (líquido, no CTS) desde mañana.
  let nextIncome: ProjectionData["nextIncome"] = null;
  for (const [i, row] of scheduled.entries()) {
    if (row.kind !== "income" || accounts.get(row.account_id)?.type === "cts") continue;
    const o = nextOccurrences(items[i], addDays(today, 1), 1, holidays)[0];
    if (o && (!nextIncome || o.date < nextIncome.date)) {
      nextIncome = { description: row.description, date: o.date, amountCents: amountOn(items[i], o.date), currency: row.currency };
    }
  }

  return {
    today,
    settings,
    result,
    accounts: accountRows,
    categories,
    scheduled,
    expected,
    variables,
    minBalanceCents: toCents(settings.min_balance_alert),
    transactions,
    fx,
    nextIncome,
  };
}
