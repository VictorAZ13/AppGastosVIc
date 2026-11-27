"use client";

import { useActionState, useState } from "react";
import { CATEGORY_ICONS, CategoryIcon } from "@/components/category-icon";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/actions";
import { CATEGORY_COLORS } from "@/lib/db/defaults";
import type { CategoryKind, CategoryRow } from "@/lib/db/types";
import { cn } from "@/lib/utils";

export function CategoryForm({
  action,
  initial,
  defaultKind = "expense",
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  initial?: CategoryRow;
  defaultKind?: CategoryKind;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [color, setColor] = useState(initial?.color ?? CATEGORY_COLORS[0]);
  const [icon, setIcon] = useState(initial?.icon ?? "tag");
  const [name, setName] = useState(initial?.name ?? "");
  const e = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
        <CategoryIcon icon={icon} color={color} size="lg" />
        <span className="font-medium">{name || "Vista previa"}</span>
      </div>

      <FormField label="Nombre" htmlFor="name" error={e.name}>
        <Input id="name" name="name" value={name} onChange={(ev) => setName(ev.target.value)} required maxLength={40} className="h-11 text-base" />
      </FormField>

      {initial ? (
        <input type="hidden" name="kind" value={initial.kind} />
      ) : (
        <FormField label="Tipo">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            {(["expense", "income"] as const).map((k) => (
              <label key={k} className="cursor-pointer rounded-md py-2 text-center text-sm font-medium has-checked:bg-background has-checked:shadow-sm">
                <input type="radio" name="kind" value={k} defaultChecked={k === defaultKind} className="sr-only" />
                {k === "expense" ? "Gasto" : "Ingreso"}
              </label>
            ))}
          </div>
        </FormField>
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Color</legend>
        <input type="hidden" name="color" value={color} />
        <div className="flex flex-wrap gap-2">
          {CATEGORY_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              aria-pressed={c === color}
              onClick={() => setColor(c)}
              className={cn("size-8 rounded-full ring-offset-2 ring-offset-background", c === color && "ring-2 ring-foreground")}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Ícono</legend>
        <input type="hidden" name="icon" value={icon} />
        <div className="grid grid-cols-7 gap-2 sm:grid-cols-10">
          {Object.keys(CATEGORY_ICONS).map((key) => (
            <button
              key={key}
              type="button"
              aria-label={key}
              aria-pressed={key === icon}
              onClick={() => setIcon(key)}
              className={cn("flex items-center justify-center rounded-lg p-1", key === icon && "bg-muted ring-2 ring-foreground/40")}
            >
              <CategoryIcon icon={key} color={color} />
            </button>
          ))}
        </div>
      </fieldset>

      {initial && (
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="archived" defaultChecked={initial.archived} className="size-5 accent-primary" />
          Archivada (no aparece al registrar)
        </label>
      )}
      {state.error && (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
        {pending ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
