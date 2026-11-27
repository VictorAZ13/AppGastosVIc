"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbErrorMessage, zodFieldErrors, type FormState } from "@/lib/actions";
import { requireUser } from "@/lib/supabase/server";

const day = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(1).max(31).nullable());

const schema = z
  .object({
    name: z.string().trim().min(1, "Ponle un nombre").max(60),
    type: z.enum(["bank", "cash", "credit_card", "cts"]),
    closing_day: day,
    payment_day: day,
    archived: z.preprocess((v) => v === "on", z.boolean()),
    is_default: z.preprocess((v) => v === "on", z.boolean()),
  })
  .superRefine((v, ctx) => {
    if (v.type !== "credit_card") return;
    if (v.closing_day == null) ctx.addIssue({ code: "custom", path: ["closing_day"], message: "Día 1–31" });
    if (v.payment_day == null) ctx.addIssue({ code: "custom", path: ["payment_day"], message: "Día 1–31" });
  });

async function save(id: string | null, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const { is_default, ...v } = parsed.data;
  const row = {
    ...v,
    closing_day: v.type === "credit_card" ? v.closing_day : null,
    payment_day: v.type === "credit_card" ? v.payment_day : null,
  };
  const { supabase, user } = await requireUser();
  const res = id
    ? await supabase.from("accounts").update(row).eq("id", id).select("id").single()
    : await supabase.from("accounts").insert(row).select("id").single();
  if (res.error) return { error: dbErrorMessage(res.error, "No se pudo guardar la cuenta.") };
  if (is_default && !v.archived && (v.type === "bank" || v.type === "cash")) {
    await supabase.from("settings").update({ default_account_id: res.data.id }).eq("user_id", user.id);
  }
  revalidatePath("/", "layout");
  redirect("/cuentas");
}

export async function createAccount(_prev: FormState, formData: FormData) {
  return save(null, formData);
}

export async function updateAccount(id: string, _prev: FormState, formData: FormData) {
  return save(id, formData);
}

export async function deleteAccount(id: string, _prev: FormState): Promise<FormState> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("accounts").delete().eq("id", id);
  if (error) return { error: dbErrorMessage(error, "No se pudo eliminar la cuenta.") };
  revalidatePath("/", "layout");
  redirect("/cuentas");
}
