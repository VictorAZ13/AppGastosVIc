"use client";

import { useActionState, useState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { FormState } from "@/lib/actions";
import { completeOnboarding } from "./actions";

const big = "h-11 text-base";

export function OnboardingForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(completeOnboarding, {});
  const [withCard, setWithCard] = useState(false);
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Saldo inicial</CardTitle>
          <CardDescription>
            Todo el dinero disponible que tienes hoy (cuentas + efectivo, sin contar tarjetas ni CTS).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <FormField label="Saldo (S/)" htmlFor="opening_balance" error={e.opening_balance}>
            <Input id="opening_balance" name="opening_balance" inputMode="decimal" placeholder="0.00" required className={big} />
          </FormField>
          <FormField
            label="Fecha del saldo"
            htmlFor="opening_date"
            error={e.opening_date}
            hint="Los movimientos desde este día (inclusive) se suman al saldo."
          >
            <Input id="opening_date" name="opening_date" type="date" defaultValue={today} required className={big} />
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sueldo</CardTitle>
          <CardDescription>Cae el día hábil anterior al último día hábil de cada mes. Puedes dejarlo vacío.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <FormField label="Sueldo neto mensual (S/)" htmlFor="salary" error={e.salary}>
            <Input id="salary" name="salary" inputMode="decimal" placeholder="Opcional" className={big} />
          </FormField>
          <FormField label="Tipo de cambio USD → PEN" htmlFor="usd_to_pen" error={e.usd_to_pen} hint="Editable luego en Configuración.">
            <Input id="usd_to_pen" name="usd_to_pen" inputMode="decimal" defaultValue="3.75" required className={big} />
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cuentas</CardTitle>
          <CardDescription>Podrás agregar más después.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Cuenta principal" htmlFor="main_name" error={e.main_name}>
              <Input id="main_name" name="main_name" defaultValue="Banco" required className={big} />
            </FormField>
            <FormField label="Tipo" htmlFor="main_type">
              <NativeSelect id="main_type" name="main_type" defaultValue="bank">
                <option value="bank">Banco</option>
                <option value="cash">Efectivo</option>
              </NativeSelect>
            </FormField>
          </div>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="with_cash" defaultChecked className="size-5 accent-primary" />
            También manejo efectivo (crea la cuenta “Efectivo”)
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="with_cts"
              className="size-5 accent-primary"
            />
            Tengo CTS (cuenta informativa, no suma al saldo disponible)
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              name="with_card"
              checked={withCard}
              onChange={(ev) => setWithCard(ev.target.checked)}
              className="size-5 accent-primary"
            />
            Tengo tarjeta de crédito
          </label>
          {withCard && (
            <div className="grid gap-4 rounded-lg border p-3 sm:grid-cols-3">
              <FormField label="Nombre" htmlFor="card_name" error={e.card_name}>
                <Input id="card_name" name="card_name" defaultValue="Visa" className={big} />
              </FormField>
              <FormField label="Día de corte" htmlFor="card_closing" error={e.card_closing}>
                <Input id="card_closing" name="card_closing" type="number" min={1} max={31} inputMode="numeric" className={big} />
              </FormField>
              <FormField label="Día de pago" htmlFor="card_payment" error={e.card_payment}>
                <Input id="card_payment" name="card_payment" type="number" min={1} max={31} inputMode="numeric" className={big} />
              </FormField>
            </div>
          )}
        </CardContent>
      </Card>

      {state.error && (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
        {pending ? "Guardando…" : "Empezar"}
      </Button>
    </form>
  );
}
