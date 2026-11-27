"use client";

import { useActionState, useState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/actions";
import { DESTINATION_LABEL, SUBCATEGORY_LABEL, type AccountRow, type ExpectedIncomeRow, type IncomeSubcategory } from "@/lib/db/types";
import { cn } from "@/lib/utils";

const big = "h-11 text-base";

export function IncomeForm({
  action,
  accounts,
  debts,
  initial,
  today,
  defaultAccountId,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  accounts: AccountRow[];
  /** Programados de gasto con fin (deudas en cuotas). */
  debts: { id: string; description: string }[];
  initial?: ExpectedIncomeRow;
  today: string;
  defaultAccountId?: string | null;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [status, setStatus] = useState<"expected" | "received">(initial ? "expected" : "received");
  const [destination, setDestination] = useState<string>(initial?.destination ?? "");
  const [prepay, setPrepay] = useState("none");
  const e = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {!initial && (
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
          {(["received", "expected"] as const).map((s) => (
            <label key={s} className={cn("cursor-pointer rounded-md py-2 text-center text-sm font-medium text-muted-foreground", status === s && "bg-background text-foreground shadow-sm")}>
              <input type="radio" name="status" value={s} checked={status === s} onChange={() => setStatus(s)} className="sr-only" />
              {s === "received" ? "Ya lo recibí" : "Lo espero"}
            </label>
          ))}
        </div>
      )}
      {initial && <input type="hidden" name="status" value="expected" />}

      <FormField label="Descripción" htmlFor="description" error={e.description}>
        <Input id="description" name="description" defaultValue={initial?.description} placeholder="Ej. Venta de guitarra" required maxLength={80} className={big} />
      </FormField>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <FormField label="Monto" htmlFor="amount" error={e.amount}>
          <Input id="amount" name="amount" inputMode="decimal" defaultValue={initial?.amount} required className={big} />
        </FormField>
        <FormField label="Moneda" htmlFor="currency">
          <NativeSelect id="currency" name="currency" defaultValue={initial?.currency ?? "PEN"} className="w-24">
            <option value="PEN">S/</option>
            <option value="USD">US$</option>
          </NativeSelect>
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label={status === "expected" ? "Fecha esperada" : "Fecha"} htmlFor="date" error={e.date}>
          <Input id="date" name="date" type="date" defaultValue={initial?.date ?? today} className={big} />
        </FormField>
        <FormField label="Cuenta" htmlFor="account_id" error={e.account_id}>
          <NativeSelect id="account_id" name="account_id" defaultValue={initial?.account_id ?? defaultAccountId ?? accounts[0]?.id}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label="Tipo" htmlFor="subcategory">
          <NativeSelect id="subcategory" name="subcategory" defaultValue={initial?.subcategory ?? "venta"}>
            {(Object.keys(SUBCATEGORY_LABEL) as IncomeSubcategory[]).map((k) => (
              <option key={k} value={k}>
                {SUBCATEGORY_LABEL[k]}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>

      {status === "expected" ? (
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="include_in_projection" defaultChecked={initial?.include_in_projection ?? false} className="mt-0.5 size-5 accent-primary" />
          <span>
            Incluir en la proyección
            <span className="block text-xs text-muted-foreground">Si está apagado, solo aparece en el escenario optimista.</span>
          </span>
        </label>
      ) : (
        <input type="hidden" name="include_in_projection" value="on" />
      )}

      <fieldset className="flex flex-col gap-3 rounded-lg border p-3">
        <legend className="px-1 text-sm font-medium">Destino (opcional)</legend>
        <NativeSelect name="destination" value={destination} onChange={(ev) => setDestination(ev.target.value)} aria-label="Destino">
          <option value="">Sin destino</option>
          {(Object.keys(DESTINATION_LABEL) as (keyof typeof DESTINATION_LABEL)[]).map((k) => (
            <option key={k} value={k}>
              {DESTINATION_LABEL[k]}
            </option>
          ))}
        </NativeSelect>
        {destination === "debt" &&
          (debts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tienes deudas en cuotas (programados de gasto con fin).</p>
          ) : (
            <>
              <FormField label="¿Qué deuda?" htmlFor="destination_scheduled_id" error={e.destination_scheduled_id}>
                <NativeSelect id="destination_scheduled_id" name="destination_scheduled_id" defaultValue={initial?.destination_scheduled_id ?? debts[0].id}>
                  {debts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.description}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              {status === "received" ? (
                <div className="grid grid-cols-2 gap-2">
                  <NativeSelect name="prepay" value={prepay} onChange={(ev) => setPrepay(ev.target.value)} aria-label="Qué hacer con la deuda">
                    <option value="none">Solo anotar el destino</option>
                    <option value="all">Cancelar el total</option>
                    <option value="count">Adelantar cuotas</option>
                  </NativeSelect>
                  {prepay === "count" && <Input name="prepay_count" type="number" min={1} defaultValue={1} aria-label="Cuotas" className={big} />}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Al confirmar que lo recibiste podrás cancelar el total o adelantar cuotas.</p>
              )}
            </>
          ))}
      </fieldset>

      <FormField label="Nota" htmlFor="note">
        <Textarea id="note" name="note" defaultValue={initial?.note ?? ""} maxLength={200} rows={2} className="text-base" />
      </FormField>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
        {pending ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
