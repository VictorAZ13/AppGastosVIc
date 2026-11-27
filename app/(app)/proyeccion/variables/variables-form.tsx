"use client";

import { useActionState } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/actions";
import { formatMoney } from "@/lib/format";
import { saveVariableEstimates } from "./actions";

export interface VariableRow {
  id: string;
  name: string;
  icon: string;
  color: string;
  average: number;
  override: number | null;
}

export function VariablesForm({ rows }: { rows: VariableRow[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveVariableEstimates, {});
  const total = rows.reduce((s, r) => s + (r.override ?? r.average), 0);
  return (
    <form action={action} className="flex flex-col gap-4">
      <ul className="divide-y rounded-xl border bg-card">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 px-3 py-2.5">
            <CategoryIcon icon={r.icon} color={r.color} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{r.name}</p>
              <p className="text-xs text-muted-foreground">Promedio 3 meses: {formatMoney(r.average)}</p>
            </div>
            <div className="w-32">
              <Input
                name={`cat_${r.id}`}
                defaultValue={r.override != null ? r.override.toFixed(2) : ""}
                placeholder={r.average.toFixed(2)}
                inputMode="decimal"
                aria-label={`Estimado mensual ${r.name}`}
                aria-invalid={Boolean(state.fieldErrors?.[`cat_${r.id}`])}
                className="h-10 text-right text-base tabular-nums"
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="text-sm">
        Total mensual estimado (con los valores guardados): <strong className="tabular-nums">{formatMoney(total)}</strong>
      </p>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state.message && <p className="text-sm text-emerald-700 dark:text-emerald-400">{state.message}</p>}
      <Button type="submit" disabled={pending} className="h-11">
        Guardar
      </Button>
    </form>
  );
}
