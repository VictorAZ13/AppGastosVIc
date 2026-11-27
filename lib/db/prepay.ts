import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Holidays } from "@/lib/dates/businessDays";
import { centsToDecimalString, fromCents } from "@/lib/finance/money";
import { prepayInstallments } from "@/lib/finance/scheduled";
import { formatMoney } from "@/lib/format";
import { toScheduledItem } from "./scheduled";
import type { ScheduledRow } from "./types";

/**
 * Adelanta cuotas de un programado: acorta el programado y registra el pago como gasto
 * vinculado (occurrence_date = última cuota cancelada, que deja de existir).
 */
export async function applyPrepayment(
  supabase: SupabaseClient,
  row: ScheduledRow,
  count: number | "all",
  today: string,
  holidays: Holidays,
  accountId?: string,
): Promise<{ amount: number; removed: number; message: string }> {
  if (row.kind !== "expense") throw new Error("Solo se pueden adelantar cuotas de un gasto");
  const r = prepayInstallments(toScheduledItem(row), today, count, holidays);
  if (r.removed.length === 0) return { amount: 0, removed: 0, message: "No hay cuotas futuras para adelantar." };

  const patch: Record<string, unknown> = {};
  if (r.patch.installments !== undefined) patch.installments = r.patch.installments;
  if (r.patch.endDate !== undefined) patch.end_date = r.patch.endDate < row.start_date ? row.start_date : r.patch.endDate;
  if (r.patch.installments === 0) {
    // La BD exige installments > 0: si no queda ninguna cuota se cierra por fecha de fin.
    patch.installments = null;
    patch.end_date = today < row.start_date ? row.start_date : today;
  }

  const last = r.removed[r.removed.length - 1];
  const label = count === "all" ? "Cancelación total" : `Adelanto de ${r.removed.length} cuota(s)`;
  const { error: txError } = await supabase.from("transactions").insert({
    date: today,
    kind: "expense",
    amount: centsToDecimalString(r.amountCents),
    currency: row.currency,
    category_id: row.category_id,
    account_id: accountId ?? row.account_id,
    note: `${label}: ${row.description}`.slice(0, 200),
    scheduled_id: row.id,
    occurrence_date: last.date,
    estimated_amount: centsToDecimalString(r.amountCents),
  });
  if (txError) throw new Error(`No se pudo registrar el pago: ${txError.message}`);

  const { error } = await supabase.from("scheduled_items").update(patch).eq("id", row.id);
  if (error) throw new Error(`No se pudo actualizar el programado: ${error.message}`);

  const amount = fromCents(r.amountCents);
  return {
    amount,
    removed: r.removed.length,
    message: `${label} por ${formatMoney(amount, row.currency)}. Quedan ${r.remainingAfter} cuota(s).`,
  };
}
