"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { zodFieldErrors, type FormState } from "@/lib/actions";
import { PERU_HOLIDAYS_SEED } from "@/lib/dates/holidays-pe";
import { isISODate } from "@/lib/dates/localDate";
import { DEFAULT_CATEGORIES } from "@/lib/db/defaults";
import { centsToDecimalString, parseAmountInput } from "@/lib/finance/money";
import { requireUser } from "@/lib/supabase/server";

const amount = (msg: string, opts: { optional?: boolean; positive?: boolean } = {}) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v && opts.optional) return null;
      const c = parseAmountInput(v);
      if (c === null || (opts.positive && c <= 0)) {
        ctx.addIssue({ code: "custom", message: msg });
        return z.NEVER;
      }
      return c;
    });

const day = z.coerce.number().int().min(1, "Día 1–31").max(31, "Día 1–31");
const checkbox = z.preprocess((v) => v === "on", z.boolean());

const schema = z
  .object({
    opening_balance: amount("Ingresa tu saldo (puede ser 0)"),
    opening_date: z.string().refine(isISODate, "Fecha inválida"),
    usd_to_pen: z.coerce.number().positive("Tipo de cambio inválido").max(20),
    salary: amount("Monto inválido", { optional: true, positive: true }),
    main_name: z.string().trim().min(1, "Ponle un nombre").max(60),
    main_type: z.enum(["bank", "cash"]),
    with_cash: checkbox,
    with_card: checkbox,
    card_name: z.string().trim().max(60).optional(),
    card_closing: z.string().optional(),
    card_payment: z.string().optional(),
    with_cts: checkbox,
  })
  .superRefine((v, ctx) => {
    if (!v.with_card) return;
    if (!v.card_name) ctx.addIssue({ code: "custom", path: ["card_name"], message: "Ponle un nombre" });
    for (const k of ["card_closing", "card_payment"] as const) {
      if (!day.safeParse(v[k]).success) ctx.addIssue({ code: "custom", path: [k], message: "Día 1–31" });
    }
  });

export async function completeOnboarding(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const v = parsed.data;

  const accounts: Record<string, unknown>[] = [
    { key: "main", name: v.main_name, type: v.main_type, is_default: true, sort: 0 },
  ];
  if (v.with_cash && v.main_type !== "cash") accounts.push({ key: "cash", name: "Efectivo", type: "cash", sort: 1 });
  if (v.with_card) {
    accounts.push({
      key: "card",
      name: v.card_name,
      type: "credit_card",
      closing_day: Number(v.card_closing),
      payment_day: Number(v.card_payment),
      sort: 2,
    });
  }
  if (v.with_cts) accounts.push({ key: "cts", name: "CTS", type: "cts", sort: 3 });

  const payload = {
    opening_balance: centsToDecimalString(v.opening_balance ?? 0),
    opening_date: v.opening_date,
    usd_to_pen: v.usd_to_pen,
    accounts,
    categories: DEFAULT_CATEGORIES,
    holidays: PERU_HOLIDAYS_SEED,
    salary: v.salary ? { amount: centsToDecimalString(v.salary), account_key: "main" } : null,
  };

  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("complete_onboarding", { payload });
  if (error) {
    if (error.code === "23505") redirect("/dashboard");
    return { error: "No se pudo guardar. ¿Aplicaste las migraciones en Supabase?" };
  }
  redirect("/dashboard");
}
