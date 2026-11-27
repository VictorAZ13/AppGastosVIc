import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { AccountRow, CategoryKind, CategoryRow, SettingsRow, TransactionRow } from "./types";

const TX_COLUMNS =
  "id, date, kind, amount, currency, category_id, account_id, note, scheduled_id, occurrence_date, created_at";

function fail(context: string, error: { message: string }): never {
  throw new Error(`${context}: ${error.message}`);
}

export const getSettings = cache(async (): Promise<SettingsRow | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("settings").select("*").maybeSingle();
  if (error) fail("settings", error);
  return data as SettingsRow | null;
});

export const listAccounts = cache(async (includeArchived = false): Promise<AccountRow[]> => {
  const supabase = await createClient();
  let q = supabase.from("accounts").select("id, name, type, closing_day, payment_day, archived, sort");
  if (!includeArchived) q = q.eq("archived", false);
  const { data, error } = await q.order("sort").order("name");
  if (error) fail("cuentas", error);
  return (data ?? []) as AccountRow[];
});

export const listCategories = cache(
  async (kind?: CategoryKind, includeArchived = false): Promise<CategoryRow[]> => {
    const supabase = await createClient();
    let q = supabase.from("categories").select("id, name, kind, color, icon, estimate_override, archived, sort");
    if (kind) q = q.eq("kind", kind);
    if (!includeArchived) q = q.eq("archived", false);
    const { data, error } = await q.order("sort").order("name");
    if (error) fail("categorías", error);
    return (data ?? []) as CategoryRow[];
  },
);

export interface TransactionFilters {
  from?: string;
  to?: string;
  categoryId?: string;
  accountId?: string;
  kind?: string;
  q?: string;
  limit?: number;
}

export async function listTransactions(f: TransactionFilters = {}): Promise<TransactionRow[]> {
  const supabase = await createClient();
  let q = supabase.from("transactions").select(TX_COLUMNS);
  if (f.from) q = q.gte("date", f.from);
  if (f.to) q = q.lte("date", f.to);
  if (f.categoryId === "none") q = q.is("category_id", null);
  else if (f.categoryId) q = q.eq("category_id", f.categoryId);
  if (f.accountId) q = q.eq("account_id", f.accountId);
  if (f.kind) q = q.eq("kind", f.kind);
  if (f.q) q = q.ilike("note", `%${f.q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  const { data, error } = await q
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(f.limit ?? 500);
  if (error) fail("movimientos", error);
  return (data ?? []) as TransactionRow[];
}

/** Todos los movimientos desde una fecha (para saldo y proyección). */
export async function listTransactionsSince(from: string): Promise<TransactionRow[]> {
  const supabase = await createClient();
  const rows: TransactionRow[] = [];
  const page = 1000;
  for (let offset = 0; ; offset += page) {
    const { data, error } = await supabase
      .from("transactions")
      .select(TX_COLUMNS)
      .gte("date", from)
      .order("date")
      .order("id")
      .range(offset, offset + page - 1);
    if (error) fail("movimientos", error);
    rows.push(...((data ?? []) as TransactionRow[]));
    if (!data || data.length < page) return rows;
  }
}

export async function getTransaction(id: string): Promise<TransactionRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("transactions").select(TX_COLUMNS).eq("id", id).maybeSingle();
  if (error) fail("movimiento", error);
  return data as TransactionRow | null;
}
