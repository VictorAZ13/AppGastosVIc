import "server-only";
import { cache } from "react";
import { toHolidaySet, type Holidays } from "@/lib/dates/businessDays";
import { recurrenceRuleSchema, type RecurrenceRule } from "@/lib/dates/recurrence";
import { toCents } from "@/lib/finance/money";
import { occurrenceKey } from "@/lib/finance/scheduled";
import type { ExpectedIncome, ScheduledItem } from "@/lib/finance/types";
import { createClient } from "@/lib/supabase/server";
import type { ExpectedIncomeRow, ScheduledRow } from "./types";

const SCHEDULED_COLUMNS =
  "id, kind, description, amount, currency, category_id, account_id, rule, params, start_date, end_date, installments, is_salary, special, active, salary_history(effective_from, amount)";

export function parseRule(row: Pick<ScheduledRow, "rule" | "params">): RecurrenceRule {
  return recurrenceRuleSchema.parse({ ...row.params, type: row.rule });
}

export function toScheduledItem(r: ScheduledRow): ScheduledItem {
  return {
    id: r.id,
    kind: r.kind,
    amountCents: toCents(r.amount),
    currency: r.currency,
    accountId: r.account_id,
    categoryId: r.category_id,
    description: r.description,
    rule: parseRule(r),
    startDate: r.start_date,
    endDate: r.end_date,
    installments: r.installments,
    amountHistory: (r.salary_history ?? []).map((h) => ({
      effectiveFrom: h.effective_from,
      amountCents: toCents(h.amount),
    })),
  };
}

export const toExpectedIncome = (r: ExpectedIncomeRow): ExpectedIncome => ({
  id: r.id,
  date: r.date,
  amountCents: toCents(r.amount),
  currency: r.currency,
  accountId: r.account_id,
  includeInProjection: r.include_in_projection,
});

export const listScheduled = cache(async (includeInactive = false): Promise<ScheduledRow[]> => {
  const supabase = await createClient();
  let q = supabase.from("scheduled_items").select(SCHEDULED_COLUMNS);
  if (!includeInactive) q = q.eq("active", true);
  const { data, error } = await q.order("kind", { ascending: false }).order("description");
  if (error) throw new Error(`programados: ${error.message}`);
  return (data ?? []) as ScheduledRow[];
});

export async function getScheduled(id: string): Promise<ScheduledRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("scheduled_items").select(SCHEDULED_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(`programado: ${error.message}`);
  return data as ScheduledRow | null;
}

export const getHolidays = cache(async (): Promise<Holidays> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("holidays").select("date");
  if (error) throw new Error(`feriados: ${error.message}`);
  return toHolidaySet((data ?? []).map((h) => h.date as string));
});

/** Claves de ocurrencias ya confirmadas (movimiento) u omitidas. */
export const getHandledOccurrences = cache(async (): Promise<Set<string>> => {
  const supabase = await createClient();
  const [tx, skips] = await Promise.all([
    supabase.from("transactions").select("scheduled_id, occurrence_date").not("scheduled_id", "is", null),
    supabase.from("scheduled_skips").select("scheduled_id, occurrence_date"),
  ]);
  if (tx.error) throw new Error(`confirmados: ${tx.error.message}`);
  if (skips.error) throw new Error(`omitidos: ${skips.error.message}`);
  const set = new Set<string>();
  for (const r of [...(tx.data ?? []), ...(skips.data ?? [])]) {
    if (r.scheduled_id && r.occurrence_date) set.add(occurrenceKey(r.scheduled_id, r.occurrence_date));
  }
  return set;
});

export const listExpectedIncomes = cache(
  async (status?: ExpectedIncomeRow["status"]): Promise<ExpectedIncomeRow[]> => {
    const supabase = await createClient();
    let q = supabase.from("expected_incomes").select("*");
    if (status) q = q.eq("status", status);
    const { data, error } = await q.order("date", { ascending: false });
    if (error) throw new Error(`ingresos excepcionales: ${error.message}`);
    return (data ?? []) as ExpectedIncomeRow[];
  },
);

/** Movimientos confirmados de un programado (para ver real vs estimado). */
export async function listConfirmations(scheduledId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select("id, date, amount, currency, occurrence_date, estimated_amount")
    .eq("scheduled_id", scheduledId)
    .order("occurrence_date", { ascending: false })
    .limit(24);
  if (error) throw new Error(`confirmaciones: ${error.message}`);
  return (data ?? []) as {
    id: string;
    date: string;
    amount: number | string;
    currency: "PEN" | "USD";
    occurrence_date: string;
    estimated_amount: number | string | null;
  }[];
}
