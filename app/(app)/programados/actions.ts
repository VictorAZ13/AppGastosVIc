"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbErrorMessage, zodFieldErrors, type FormState } from "@/lib/actions";
import { isISODate, todayInLima } from "@/lib/dates/localDate";
import { recurrenceRuleSchema } from "@/lib/dates/recurrence";
import { applyPrepayment } from "@/lib/db/prepay";
import { getHolidays, getScheduled } from "@/lib/db/scheduled";
import { estimateGratificacion } from "@/lib/finance/gratificacion";
import { centsToDecimalString, fromCents, parseAmountInput } from "@/lib/finance/money";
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

const optionalId = z
  .string()
  .optional()
  .transform((v) => v || null)
  .pipe(z.uuid().nullable());

const schema = z
  .object({
    kind: z.enum(["income", "expense"]),
    description: z.string().trim().min(1, "Describe el programado").max(80),
    amount: amountField,
    currency: z.enum(["PEN", "USD"]),
    category_id: optionalId,
    account_id: z.uuid("Elige una cuenta"),
    rule: z.enum(["fixed_day", "penultimate_business_day", "last_business_day", "weekly", "yearly"]),
    day: z.string().optional(),
    weekday: z.string().optional(),
    month: z.string().optional(),
    adjust: z.enum(["none", "previous", "next"]).optional(),
    start_date: z.string().refine(isISODate, "Fecha inválida"),
    end_mode: z.enum(["none", "end_date", "installments"]),
    end_date: z.string().optional(),
    installments: z.string().optional(),
    active: z.preprocess((v) => v === "on", z.boolean()),
  })
  .transform((v, ctx) => {
    const params: Record<string, unknown> = {};
    if (v.rule === "fixed_day" || v.rule === "yearly") {
      params.day = Number(v.day);
      if (v.adjust && v.adjust !== "none") params.adjust = v.adjust;
    }
    if (v.rule === "yearly") params.month = Number(v.month);
    if (v.rule === "weekly") params.weekday = Number(v.weekday);
    const rule = recurrenceRuleSchema.safeParse({ type: v.rule, ...params });
    if (!rule.success) {
      const path = rule.error.issues[0]?.path[0];
      ctx.addIssue({ code: "custom", path: [String(path ?? "day")], message: "Valor inválido" });
      return z.NEVER;
    }
    let end_date: string | null = null;
    let installments: number | null = null;
    if (v.end_mode === "end_date") {
      if (!v.end_date || !isISODate(v.end_date) || v.end_date < v.start_date) {
        ctx.addIssue({ code: "custom", path: ["end_date"], message: "Fecha de fin inválida (≥ inicio)" });
        return z.NEVER;
      }
      end_date = v.end_date;
    }
    if (v.end_mode === "installments") {
      const n = Number(v.installments);
      if (!Number.isInteger(n) || n < 1 || n > 600) {
        ctx.addIssue({ code: "custom", path: ["installments"], message: "Número de cuotas inválido" });
        return z.NEVER;
      }
      installments = n;
    }
    return {
      kind: v.kind,
      description: v.description,
      amount: centsToDecimalString(v.amount),
      currency: v.currency,
      category_id: v.category_id,
      account_id: v.account_id,
      rule: v.rule,
      params,
      start_date: v.start_date,
      end_date,
      installments,
      active: v.active,
    };
  });

export async function createScheduled(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse({ ...Object.fromEntries(formData), active: "on" });
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("scheduled_items").insert(parsed.data).select("id").single();
  if (error) return { error: dbErrorMessage(error, "No se pudo guardar.") };
  refresh();
  redirect(`/programados/${data.id}`);
}

export async function updateScheduled(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("scheduled_items").update(parsed.data).eq("id", id);
  if (error) return { error: dbErrorMessage(error, "No se pudo guardar.") };
  refresh();
  redirect(`/programados/${id}`);
}

export async function deleteScheduled(id: string, _prev: FormState): Promise<FormState> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("scheduled_items").delete().eq("id", id);
  if (error) return { error: dbErrorMessage(error, "No se pudo eliminar.") };
  refresh();
  redirect("/programados");
}

/** Nuevo monto desde una fecha (historial). */
export async function addAmountChange(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ amount: amountField, effective_from: z.string().refine(isISODate, "Fecha inválida") })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("salary_history").upsert(
    { scheduled_id: id, effective_from: parsed.data.effective_from, amount: centsToDecimalString(parsed.data.amount) },
    { onConflict: "scheduled_id,effective_from" },
  );
  if (error) return { error: dbErrorMessage(error, "No se pudo guardar el nuevo monto.") };
  refresh();
  return { ok: true, message: "Monto actualizado." };
}

export async function deleteAmountChange(id: string, effectiveFrom: string): Promise<void> {
  const { supabase } = await requireUser();
  await supabase.from("salary_history").delete().eq("scheduled_id", id).eq("effective_from", effectiveFrom);
  refresh();
}

export async function prepay(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const mode = formData.get("mode");
  const n = Number(formData.get("count"));
  if (mode !== "all" && (!Number.isInteger(n) || n < 1)) return { fieldErrors: { count: "Cuotas ≥ 1" } };
  const row = await getScheduled(id);
  if (!row) return { error: "No existe el programado." };
  const { supabase } = await requireUser();
  try {
    const r = await applyPrepayment(supabase, row, mode === "all" ? "all" : n, todayInLima(), await getHolidays(), String(formData.get("account_id") || row.account_id));
    refresh();
    return { ok: true, message: r.message };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No se pudo adelantar." };
  }
}

/** Crea gratificaciones (julio/diciembre) y opcionalmente CTS (mayo/noviembre) como programados anuales. */
export async function setupBenefits(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({
      salary: amountField,
      months: z.coerce.number().int().min(0).max(6),
      account_id: z.uuid("Elige la cuenta donde llega"),
      with_cts: z.preprocess((v) => v === "on", z.boolean()),
      cts_amount: z.string().optional(),
      cts_account_id: z.string().optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const v = parsed.data;
  const { supabase } = await requireUser();
  const today = todayInLima();

  const { data: cats } = await supabase.from("categories").select("id, name").eq("kind", "income");
  const catId = (name: string) => cats?.find((c) => c.name === name)?.id ?? null;
  const estimate = estimateGratificacion(fromCents(v.salary), v.months);

  const rows: Record<string, unknown>[] = [7, 12].map((month) => ({
    kind: "income",
    description: `Gratificación ${month === 7 ? "julio" : "diciembre"}`,
    amount: estimate.toFixed(2),
    currency: "PEN",
    category_id: catId("Gratificación"),
    account_id: v.account_id,
    rule: "yearly",
    params: { month, day: 15, adjust: "previous" },
    start_date: today,
    special: "gratificacion",
  }));

  if (v.with_cts) {
    const cts = parseAmountInput(v.cts_amount ?? "");
    if (!cts || cts <= 0) return { fieldErrors: { cts_amount: "Monto estimado de cada depósito" } };
    if (!v.cts_account_id) return { fieldErrors: { cts_account_id: "Necesitas una cuenta tipo CTS" } };
    for (const month of [5, 11]) {
      rows.push({
        kind: "income",
        description: `CTS ${month === 5 ? "mayo" : "noviembre"}`,
        amount: centsToDecimalString(cts),
        currency: "PEN",
        category_id: null,
        account_id: v.cts_account_id,
        rule: "yearly",
        params: { month, day: 15, adjust: "previous" },
        start_date: today,
        special: "cts",
      });
    }
  }

  const { error } = await supabase.from("scheduled_items").insert(rows);
  if (error) return { error: dbErrorMessage(error, "No se pudieron crear.") };
  refresh();
  redirect("/programados");
}
