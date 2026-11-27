"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/lib/actions";
import { centsToDecimalString, parseAmountInput } from "@/lib/finance/money";
import { requireUser } from "@/lib/supabase/server";

/** Guarda el gasto variable mensual manual por categoría (vacío = usar el promedio). */
export async function saveVariableEstimates(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const errors: Record<string, string> = {};
  const updates: { id: string; value: string | null }[] = [];
  for (const [key, raw] of formData.entries()) {
    if (!key.startsWith("cat_")) continue;
    const id = key.slice(4);
    const text = String(raw).trim();
    if (!text) {
      updates.push({ id, value: null });
      continue;
    }
    const cents = parseAmountInput(text);
    if (cents === null || cents < 0) errors[key] = "Monto inválido";
    else updates.push({ id, value: centsToDecimalString(cents) });
  }
  if (Object.keys(errors).length) return { fieldErrors: errors, error: "Revisa los montos marcados." };
  for (const u of updates) {
    const { error } = await supabase.from("categories").update({ estimate_override: u.value }).eq("id", u.id);
    if (error) return { error: "No se pudo guardar." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Guardado. La proyección ya usa estos montos." };
}
