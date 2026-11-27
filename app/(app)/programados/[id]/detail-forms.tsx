"use client";

import { useActionState, useState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { FormState } from "@/lib/actions";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

export function AmountChangeForm({ action, today }: { action: Action; today: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <FormField label="Nuevo monto" htmlFor="new_amount" error={e.amount}>
          <Input id="new_amount" name="amount" inputMode="decimal" className="h-11 text-base" />
        </FormField>
        <FormField label="Desde" htmlFor="effective_from" error={e.effective_from}>
          <Input id="effective_from" name="effective_from" type="date" defaultValue={today} className="h-11 text-base" />
        </FormField>
      </div>
      <Button type="submit" variant="secondary" disabled={pending} className="h-11">
        Guardar nuevo monto
      </Button>
      {state.message && <p className="text-sm text-emerald-700 dark:text-emerald-400">{state.message}</p>}
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
    </form>
  );
}

export function PrepayForm({
  action,
  remaining,
  installmentAmount,
  accounts,
  defaultAccountId,
}: {
  action: Action;
  remaining: number;
  installmentAmount: string;
  accounts: { id: string; name: string }[];
  defaultAccountId: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [mode, setMode] = useState<"count" | "all">("count");
  return (
    <form
      action={formAction}
      onSubmit={(ev) => {
        if (!window.confirm("Se registrará el pago y se acortará el programado. ¿Continuar?")) ev.preventDefault();
      }}
      className="flex flex-col gap-2"
    >
      <p className="text-sm text-muted-foreground">
        Quedan {remaining} cuota(s) de {installmentAmount}. Se cancelan las últimas; las próximas siguen igual.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <NativeSelect name="mode" value={mode} onChange={(ev) => setMode(ev.target.value as "count" | "all")} aria-label="Modo">
          <option value="count">Adelantar cuotas</option>
          <option value="all">Cancelar el total</option>
        </NativeSelect>
        {mode === "count" ? (
          <Input name="count" type="number" min={1} max={remaining} defaultValue={1} aria-label="Cuotas" className="h-11 text-base" />
        ) : (
          <span />
        )}
        <NativeSelect name="account_id" defaultValue={defaultAccountId} aria-label="Pagar desde" className="col-span-2">
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              Pagar desde {a.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <Button type="submit" variant="secondary" disabled={pending} className="h-11">
        {mode === "all" ? "Cancelar deuda" : "Adelantar"}
      </Button>
      {state.fieldErrors?.count && <p className="text-sm text-destructive">{state.fieldErrors.count}</p>}
      {state.message && <p className="text-sm text-emerald-700 dark:text-emerald-400">{state.message}</p>}
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
    </form>
  );
}
