import type { z } from "zod";

/** Estado devuelto por los Server Actions de formularios. */
export interface FormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  ok?: boolean;
  /** Mensaje informativo tras una acción exitosa. */
  message?: string;
}

export function zodFieldErrors(error: z.ZodError): FormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    fieldErrors[key] ??= issue.message;
  }
  return { fieldErrors, error: "Revisa los campos marcados." };
}

/** Mensaje amigable para errores de Postgres comunes. */
export function dbErrorMessage(error: { code?: string; message: string }, fallback: string): string {
  if (error.code === "23503") return "No se puede borrar: tiene registros asociados. Puedes archivarlo.";
  if (error.code === "23505") return "Ya existe un registro con esos datos.";
  if (error.code === "42501") return "No tienes permiso para esta operación.";
  return fallback;
}
