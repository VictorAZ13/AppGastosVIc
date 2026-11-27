"use client";

import { useActionState, useState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { FormState } from "@/lib/actions";
import { ACCOUNT_TYPE_LABEL, type AccountRow } from "@/lib/db/types";
import type { AccountType } from "@/lib/finance/types";

export function AccountForm({
  action,
  initial,
  isDefault = false,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  initial?: AccountRow;
  isDefault?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [type, setType] = useState<AccountType>(initial?.type ?? "bank");
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormField label="Nombre" htmlFor="name" error={e.name}>
        <Input id="name" name="name" defaultValue={initial?.name} required maxLength={60} className="h-11 text-base" />
      </FormField>
      <FormField label="Tipo" htmlFor="type" error={e.type}>
        <NativeSelect id="type" name="type" value={type} onChange={(ev) => setType(ev.target.value as AccountType)}>
          {(Object.keys(ACCOUNT_TYPE_LABEL) as AccountType[]).map((t) => (
            <option key={t} value={t}>
              {ACCOUNT_TYPE_LABEL[t]}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      {type === "credit_card" && (
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Día de corte" htmlFor="closing_day" error={e.closing_day}>
            <Input id="closing_day" name="closing_day" type="number" min={1} max={31} inputMode="numeric" defaultValue={initial?.closing_day ?? ""} className="h-11 text-base" />
          </FormField>
          <FormField label="Día de pago" htmlFor="payment_day" error={e.payment_day}>
            <Input id="payment_day" name="payment_day" type="number" min={1} max={31} inputMode="numeric" defaultValue={initial?.payment_day ?? ""} className="h-11 text-base" />
          </FormField>
          <p className="col-span-2 -mt-2 text-xs text-muted-foreground">
            Las compras con esta tarjeta bajan tu saldo disponible en la fecha de pago de su ciclo.
          </p>
        </div>
      )}
      {type === "cts" && (
        <p className="text-xs text-muted-foreground">
          La CTS es informativa: no suma a tu saldo disponible ni a la proyección. Si retiras, registra un ingreso en tu banco.
        </p>
      )}
      {(type === "bank" || type === "cash") && (
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="is_default" defaultChecked={isDefault} className="size-5 accent-primary" />
          Cuenta por defecto para gastos rápidos
        </label>
      )}
      {initial && (
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="archived" defaultChecked={initial.archived} className="size-5 accent-primary" />
          Archivada (no aparece al registrar movimientos)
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
