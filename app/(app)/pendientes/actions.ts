"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dbErrorMessage, zodFieldErrors, type FormState } from "@/lib/actions";
import { isISODate } from "@/lib/dates/localDate";
import { registerReceived } from "@/lib/db/expected";
import { getScheduled, toScheduledItem } from "@/lib/db/scheduled";
import type { ExpectedIncomeRow } from "@/lib/db/types";
import { centsToDecimalString, parseAmountInput } from "@/lib/finance/money";
import { amountOn } from "@/lib/finance/scheduled";
import { requireUser } from "@/lib/supabase/server";

const refresh = () => revalidatePath("/", "layout");

const amountField = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const c = parseAmountInput(v);
    if (c === null || c <= 0) {
      ctx.addIssue({ code: "custom", message: "Monto mayor a 0" });
      return z.NEVER;
    }
    return c;
  });

const confirmSchema = z.object({
  scheduled_id: z.uuid(),
  occurrence_date: z.string().refine(isISODate),
  amount: amountField,
  date: z.string().refine(isISODate, "Fecha inválida"),
  account_id: z.uuid("Elige una cuenta"),
});

export async function confirmOccurrence(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = confirmSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const v = parsed.data;
  const row = await getScheduled(v.scheduled_id);
  if (!row) return { error: "El programado ya no existe." };
  const estimated = amountOn(toScheduledItem(row), v.occurrence_date);

  const { supabase } = await requireUser();
  const { error } = await supabase.from("transactions").insert({
    date: v.date,
    kind: row.kind,
    amount: centsToDecimalString(v.amount),
    currency: row.currency,
    category_id: row.category_id,
    account_id: v.account_id,
    note: row.description,
    scheduled_id: row.id,
    occurrence_date: v.occurrence_date,
    estimated_amount: centsToDecimalString(estimated),
  });
  if (error) {
    if (error.code === "23505") return { error: "Esta ocurrencia ya fue confirmada." };
    return { error: dbErrorMessage(error, "No se pudo confirmar.") };
  }
  refresh();
  return { ok: true };
}

export async function skipOccurrence(scheduledId: string, occurrenceDate: string): Promise<void> {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("scheduled_skips")
    .upsert({ scheduled_id: scheduledId, occurrence_date: occurrenceDate }, { onConflict: "scheduled_id,occurrence_date" });
  if (error) throw new Error("No se pudo omitir.");
  refresh();
}

const receiveSchema = z.object({
  amount: amountField,
  date: z.string().refine(isISODate, "Fecha inválida"),
  account_id: z.uuid("Elige una cuenta"),
  prepay: z.enum(["none", "all", "count"]).default("none"),
  prepay_count: z.coerce.number().int().min(1).optional(),
});

/** Marca un ingreso excepcional como recibido (y aplica el destino "pagar deuda" si se pidió). */
export async function receiveExpectedIncome(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = receiveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const v = parsed.data;
  const { supabase } = await requireUser();
  const { data: income, error: e1 } = await supabase.from("expected_incomes").select("*").eq("id", id).single();
  if (e1 || !income) return { error: "No se encontró el ingreso." };
  const inc = income as ExpectedIncomeRow;
  if (inc.status === "received") return { error: "Ya estaba registrado como recibido." };

  try {
    const message = await registerReceived(supabase, inc, v);
    refresh();
    return { ok: true, message: message ?? "Ingreso registrado." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No se pudo registrar." };
  }
}

export async function rescheduleExpectedIncome(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const date = String(formData.get("date") ?? "");
  if (!isISODate(date)) return { fieldErrors: { date: "Fecha inválida" } };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("expected_incomes").update({ date }).eq("id", id);
  if (error) return { error: dbErrorMessage(error, "No se pudo cambiar la fecha.") };
  refresh();
  return { ok: true };
}

export async function discardExpectedIncome(id: string): Promise<void> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("expected_incomes").update({ status: "discarded" }).eq("id", id);
  if (error) throw new Error("No se pudo descartar.");
  refresh();
}
