"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbErrorMessage, zodFieldErrors, type FormState } from "@/lib/actions";
import { requireUser } from "@/lib/supabase/server";

const schema = z.object({
  name: z.string().trim().min(1, "Ponle un nombre").max(40),
  kind: z.enum(["expense", "income"]),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color inválido"),
  icon: z.string().min(1).max(40),
  archived: z.preprocess((v) => v === "on", z.boolean()),
});

async function save(id: string | null, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const { supabase } = await requireUser();
  const { kind, ...rest } = parsed.data;
  const { error } = id
    ? await supabase.from("categories").update(rest).eq("id", id)
    : await supabase.from("categories").insert({ ...rest, kind, sort: 999 });
  if (error) return { error: dbErrorMessage(error, "No se pudo guardar la categoría.") };
  revalidatePath("/", "layout");
  redirect("/categorias");
}

export async function createCategory(_prev: FormState, formData: FormData) {
  return save(null, formData);
}

export async function updateCategory(id: string, _prev: FormState, formData: FormData) {
  return save(id, formData);
}

export async function deleteCategory(id: string, _prev: FormState): Promise<FormState> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return { error: dbErrorMessage(error, "No se pudo eliminar la categoría.") };
  revalidatePath("/", "layout");
  redirect("/categorias");
}
