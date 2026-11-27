import "server-only";
import { todayInLima } from "@/lib/dates/localDate";
import { fromCents } from "@/lib/finance/money";
import { pendingOccurrences } from "@/lib/finance/scheduled";
import { getSettings } from "./queries";
import { getHandledOccurrences, getHolidays, listExpectedIncomes, listScheduled, toScheduledItem } from "./scheduled";
import type { ExpectedIncomeRow, ScheduledRow } from "./types";

export type PendingEntry =
  | {
      type: "scheduled";
      key: string;
      scheduled: ScheduledRow;
      occurrenceDate: string;
      index: number;
      /** Monto estimado (según historial). */
      amount: number;
    }
  | { type: "expected"; key: string; income: ExpectedIncomeRow };

/** Programados vencidos sin confirmar/omitir + ingresos esperados cuya fecha ya pasó. */
export async function getPending(): Promise<PendingEntry[]> {
  const settings = await getSettings();
  if (!settings) return [];
  const today = todayInLima();
  const [rows, handled, holidays, expected] = await Promise.all([
    listScheduled(),
    getHandledOccurrences(),
    getHolidays(),
    listExpectedIncomes("expected"),
  ]);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const out: PendingEntry[] = [];
  for (const p of pendingOccurrences(rows.map(toScheduledItem), handled, settings.opening_date, today, holidays)) {
    out.push({
      type: "scheduled",
      key: `${p.item.id}|${p.date}`,
      scheduled: byId.get(p.item.id)!,
      occurrenceDate: p.date,
      index: p.index,
      amount: fromCents(p.amountCents),
    });
  }
  for (const e of expected) {
    if (e.date <= today) out.push({ type: "expected", key: e.id, income: e });
  }
  const dateOf = (p: PendingEntry) => (p.type === "scheduled" ? p.occurrenceDate : p.income.date);
  return out.sort((a, b) => dateOf(a).localeCompare(dateOf(b)));
}

