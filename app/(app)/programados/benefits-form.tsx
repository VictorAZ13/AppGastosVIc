"use client";

import { useActionState, useState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { FormState } from "@/lib/actions";
import type { AccountRow } from "@/lib/db/types";
import { estimateGratificacion } from "@/lib/finance/gratificacion";
import { parseAmountInput } from "@/lib/finance/money";
import { formatMoney } from "@/lib/format";
import { setupBenefits } from "./actions";

export function BenefitsForm({
  accounts,
  salary,
  defaultAccountId,
}: {
  accounts: AccountRow[];
  salary?: string;
  defaultAccountId?: string | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(setupBenefits, {});
  const [base, setBase] = useState(salary ?? "");
  const [months, setMonths] = useState(6);
  const [withCts, setWithCts] = useState(false);
  const e = state.fieldErrors ?? {};
  const cents = parseAmountInput(base);
  const estimate = cents ? estimateGratificacion(cents / 100, months) : 0;
  const liquid = accounts.filter((a) => a.type === "bank" || a.type === "cash");
  const ctsAccounts = accounts.filter((a) => a.type === "cts");

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Sueldo bruto (S/)" htmlFor="salary" error={e.salary}>
          <Input id="salary" name="salary" inputMode="decimal" value={base} onChange={(ev) => setBase(ev.target.value)} className="h-11 text-base" />
        </FormField>
        <FormField label="Meses completos en el semestre" htmlFor="months" error={e.months}>
          <Input id="months" name="months" type="number" min={0} max={6} value={months} onChange={(ev) => setMonths(Number(ev.target.value))} className="h-11 text-base" />
        </FormField>
      </div>
      <p className="text-sm">
        Estimado por gratificación (bruto + 9%): <strong className="tabular-nums">{formatMoney(estimate)}</strong>. Llega el
        15 de julio y diciembre (o el día hábil anterior). Al confirmarla registrarás lo que realmente llegó.
      </p>
      <FormField label="Cuenta donde llega" htmlFor="account_id">
        <NativeSelect id="account_id" name="account_id" defaultValue={defaultAccountId ?? liquid[0]?.id}>
          {liquid.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="with_cts" checked={withCts} onChange={(ev) => setWithCts(ev.target.checked)} className="size-5 accent-primary" />
        También registrar los depósitos de CTS (mayo y noviembre, informativos)
      </label>
      {withCts &&
        (ctsAccounts.length === 0 ? (
          <p className="text-sm text-destructive">Primero crea una cuenta tipo CTS en Cuentas.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Depósito estimado (S/)" htmlFor="cts_amount" error={e.cts_amount}>
              <Input id="cts_amount" name="cts_amount" inputMode="decimal" className="h-11 text-base" />
            </FormField>
            <FormField label="Cuenta CTS" htmlFor="cts_account_id" error={e.cts_account_id}>
              <NativeSelect id="cts_account_id" name="cts_account_id">
                {ctsAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </div>
        ))}
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending} className="h-11">
        {pending ? "Creando…" : "Crear programados"}
      </Button>
    </form>
  );
}
