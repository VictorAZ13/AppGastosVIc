"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbErrorMessage, zodFieldErrors, type FormState } from "@/lib/actions";
import { isISODate } from "@/lib/dates/localDate";
import { registerReceived } from "@/lib/db/expected";
import type { ExpectedIncomeRow } from "@/lib/db/types";
import { centsToDecimalString, parseAmountInput } from "@/lib/finance/money";
import { requireUser } from "@/lib/supabase/server";

const refresh = () => revalidatePath("/", "layout");

const schema = z
  .object({
    description: z.string().trim().min(1, "Describe el ingreso").max(80),
    amount: z.string().trim(),
    currency: z.enum(["PEN", "USD"]),
    date: z.string().refine(isISODate, "Fecha inválida"),
    account_id: z.uuid("Elige una cuenta"),
    subcategory: z.enum(["venta", "reembolso", "freelance", "regalo", "otro"]),
    note: z.string().trim().max(200).optional(),
    status: z.enum(["expected", "received"]),
    include_in_projection: z.preprocess((v) => v === "on", z.boolean()),
    destination: z.enum(["", "debt", "savings", "free"]).optional(),
    destination_scheduled_id: z.string().optional(),
    prepay: z.enum(["none", "all", "count"]).default("none"),
    prepay_count: z.coerce.number().int().min(1).optional(),
  })
  .transform((v, ctx) => {
    const cents = parseAmountInput(v.amount);
    if (cents === null || cents <= 0) {
      ctx.addIssue({ code: "custom", path: ["amount"], message: "Monto mayor a 0" });
      return z.NEVER;
    }
    const destination = v.destination || null;
    const debtId = destination === "debt" ? v.destination_scheduled_id || null : null;
    if (destination === "debt" && !debtId) {
      ctx.addIssue({ code: "custom", path: ["destination_scheduled_id"], message: "Elige la deuda" });
      return z.NEVER;
    }
    return {
      row: {
        description: v.description,
        amount: centsToDecimalString(cents),
        currency: v.currency,
        date: v.date,
        account_id: v.account_id,
        subcategory: v.subcategory,
        note: v.note || null,
        include_in_projection: v.include_in_projection,
        destination,
        destination_scheduled_id: debtId,
      },
      cents,
      status: v.status,
      prepay: v.prepay,
      prepay_count: v.prepay_count,
    };
  });

export async function createExpectedIncome(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const v = parsed.data;
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("expected_incomes")
    .insert({ ...v.row, status: "expected" })
    .select("*")
    .single();
  if (error) return { error: dbErrorMessage(error, "No se pudo guardar.") };
  if (v.status === "received") {
    try {
      await registerReceived(supabase, data as ExpectedIncomeRow, {
        amount: v.cents,
        date: v.row.date,
        account_id: v.row.account_id,
        prepay: v.prepay,
        prepay_count: v.prepay_count,
      });
    } catch (e) {
      return { error: e instanceof Error ? e.message : "No se pudo registrar." };
    }
  }
  refresh();
  redirect("/ingresos-extra");
}

export async function updateExpectedIncome(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse({ ...Object.fromEntries(formData), status: "expected" });
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("expected_incomes").update(parsed.data.row).eq("id", id).eq("status", "expected");
  if (error) return { error: dbErrorMessage(error, "No se pudo guardar.") };
  refresh();
  redirect("/ingresos-extra");
}

export async function deleteExpectedIncome(id: string, _prev: FormState): Promise<FormState> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("expected_incomes").delete().eq("id", id);
  if (error) return { error: dbErrorMessage(error, "No se pudo eliminar.") };
  refresh();
  redirect("/ingresos-extra");
}
