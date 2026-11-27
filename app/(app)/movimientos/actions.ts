"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbErrorMessage, zodFieldErrors, type FormState } from "@/lib/actions";
import { isISODate, todayInLima } from "@/lib/dates/localDate";
import { centsToDecimalString, parseAmountInput } from "@/lib/finance/money";
import { formatMoney } from "@/lib/format";
import { requireUser } from "@/lib/supabase/server";

const optionalId = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .pipe(z.uuid().nullable());

const schema = z
  .object({
    kind: z.enum(["expense", "income", "adjustment"]),
    amount: z.string().trim(),
    currency: z.enum(["PEN", "USD"]).default("PEN"),
    date: z.string().refine(isISODate, "Fecha inválida"),
    account_id: z.uuid("Elige una cuenta"),
    category_id: optionalId,
    note: z.string().trim().max(200, "Máximo 200 caracteres").optional(),
  })
  .transform((v, ctx) => {
    const cents = parseAmountInput(v.amount);
    const valid = cents !== null && (v.kind === "adjustment" ? cents !== 0 : cents > 0);
    if (!valid) {
      ctx.addIssue({
        code: "custom",
        path: ["amount"],
        message: v.kind === "adjustment" ? "Monto distinto de 0 (negativo resta)" : "Monto mayor a 0",
      });
      return z.NEVER;
    }
    return {
      kind: v.kind,
      amount: centsToDecimalString(cents),
      currency: v.currency,
      date: v.date,
      account_id: v.account_id,
      category_id: v.kind === "adjustment" ? null : v.category_id,
      note: v.note || null,
    };
  });

function refresh() {
  revalidatePath("/", "layout");
}

export async function createTransaction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("transactions").insert(parsed.data);
  if (error) return { error: dbErrorMessage(error, "No se pudo guardar el movimiento.") };
  refresh();
  redirect("/movimientos");
}

export async function updateTransaction(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("transactions").update(parsed.data).eq("id", id);
  if (error) return { error: dbErrorMessage(error, "No se pudo actualizar el movimiento.") };
  refresh();
  redirect("/movimientos");
}

export async function deleteTransaction(id: string): Promise<void> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) throw new Error("No se pudo eliminar el movimiento.");
  refresh();
  redirect("/movimientos");
}

export interface QuickState extends FormState {
  /** Mensaje de confirmación del último gasto guardado. */
  saved?: string;
  /** Contador para que el cliente sepa que hubo un guardado nuevo. */
  n?: number;
}

/** Gasto rápido: monto + tocar categoría (el botón de la categoría envía el formulario). */
export async function quickExpense(prev: QuickState, formData: FormData): Promise<QuickState> {
  const parsed = schema.safeParse({
    kind: "expense",
    amount: formData.get("amount") ?? "",
    currency: formData.get("currency") ?? "PEN",
    date: todayInLima(),
    account_id: formData.get("account_id") ?? "",
    category_id: formData.get("category_id") ?? "",
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { ...zodFieldErrors(parsed.error), n: prev.n };
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("transactions")
    .insert(parsed.data)
    .select("categories(name)")
    .single();
  if (error) return { error: dbErrorMessage(error, "No se pudo guardar."), n: prev.n };
  refresh();
  const cat = (data as { categories: { name: string } | { name: string }[] | null }).categories;
  const label = Array.isArray(cat) ? cat[0]?.name : cat?.name;
  const amount = formatMoney(Number(parsed.data.amount), parsed.data.currency);
  return { saved: `Guardado ${amount}${label ? ` en ${label}` : ""}`, n: (prev.n ?? 0) + 1 };
}
