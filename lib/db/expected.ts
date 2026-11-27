import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { todayInLima } from "@/lib/dates/localDate";
import { centsToDecimalString } from "@/lib/finance/money";
import { applyPrepayment } from "./prepay";
import { getHolidays, getScheduled } from "./scheduled";
import { SUBCATEGORY_CATEGORY, type ExpectedIncomeRow } from "./types";

export interface ReceiveInput {
  /** céntimos */
  amount: number;
  date: string;
  account_id: string;
  prepay: "none" | "all" | "count";
  prepay_count?: number;
}

/** Registra el movimiento de un ingreso excepcional recibido y aplica el destino "pagar deuda". */
export async function registerReceived(
  supabase: SupabaseClient,
  inc: ExpectedIncomeRow,
  v: ReceiveInput,
): Promise<string | null> {
  const { data: cat } = await supabase
    .from("categories")
    .select("id")
    .eq("kind", "income")
    .eq("name", SUBCATEGORY_CATEGORY[inc.subcategory])
    .maybeSingle();

  const { error } = await supabase.from("transactions").insert({
    date: v.date,
    kind: "income",
    amount: centsToDecimalString(v.amount),
    currency: inc.currency,
    category_id: cat?.id ?? null,
    account_id: v.account_id,
    note: inc.description.slice(0, 200),
    expected_income_id: inc.id,
  });
  if (error) throw new Error(`No se pudo registrar el ingreso: ${error.message}`);

  const { error: e2 } = await supabase
    .from("expected_incomes")
    .update({ status: "received", amount: centsToDecimalString(v.amount), date: v.date, account_id: v.account_id })
    .eq("id", inc.id);
  if (e2) throw new Error(`No se pudo actualizar el ingreso: ${e2.message}`);

  if (inc.destination === "debt" && inc.destination_scheduled_id && v.prepay !== "none") {
    const row = await getScheduled(inc.destination_scheduled_id);
    if (row) {
      const count = v.prepay === "all" ? "all" : (v.prepay_count ?? 1);
      const r = await applyPrepayment(supabase, row, count, todayInLima(), await getHolidays(), v.account_id);
      return r.message;
    }
  }
  return null;
}
