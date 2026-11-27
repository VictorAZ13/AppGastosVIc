"use client";

import { useActionState, useState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { FormState } from "@/lib/actions";
import { MONTH_NAMES, WEEKDAYS } from "@/lib/dates/describe";
import type { AccountRow, CategoryRow, ScheduledRow } from "@/lib/db/types";
import { cn } from "@/lib/utils";

const RULES = [
  { value: "fixed_day", label: "Día fijo del mes" },
  { value: "penultimate_business_day", label: "Penúltimo día hábil (como el sueldo)" },
  { value: "last_business_day", label: "Último día hábil del mes" },
  { value: "weekly", label: "Semanal" },
  { value: "yearly", label: "Anual (fecha fija)" },
] as const;

const big = "h-11 text-base";

export function ScheduledForm({
  action,
  accounts,
  categories,
  initial,
  today,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  accounts: AccountRow[];
  categories: CategoryRow[];
  initial?: ScheduledRow;
  today: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [kind, setKind] = useState<"income" | "expense">(initial?.kind ?? "expense");
  const [rule, setRule] = useState(initial?.rule ?? "fixed_day");
  const [endMode, setEndMode] = useState(
    initial?.installments != null ? "installments" : initial?.end_date ? "end_date" : "none",
  );
  const e = state.fieldErrors ?? {};
  const p = (initial?.params ?? {}) as { day?: number; weekday?: number; month?: number; adjust?: string };
  const cats = categories.filter((c) => c.kind === kind);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        {(["expense", "income"] as const).map((k) => (
          <label key={k} className={cn("cursor-pointer rounded-md py-2 text-center text-sm font-medium text-muted-foreground", kind === k && "bg-background text-foreground shadow-sm")}>
            <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
            {k === "expense" ? "Gasto" : "Ingreso"}
          </label>
        ))}
      </div>

      <FormField label="Descripción" htmlFor="description" error={e.description}>
        <Input id="description" name="description" defaultValue={initial?.description} placeholder="Ej. Maestría, Refrigeradora (cuotas)" required maxLength={80} className={big} />
      </FormField>

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <FormField label="Monto" htmlFor="amount" error={e.amount}>
          <Input id="amount" name="amount" inputMode="decimal" defaultValue={initial?.amount} placeholder="0.00" required className={big} />
        </FormField>
        <FormField label="Moneda" htmlFor="currency">
          <NativeSelect id="currency" name="currency" defaultValue={initial?.currency ?? "PEN"} className="w-24">
            <option value="PEN">S/</option>
            <option value="USD">US$</option>
          </NativeSelect>
        </FormField>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Categoría" htmlFor="category_id">
          <NativeSelect id="category_id" name="category_id" defaultValue={initial?.category_id ?? ""} key={kind}>
            <option value="">Sin categoría</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label="Cuenta" htmlFor="account_id" error={e.account_id} hint="Si es una tarjeta, baja el saldo en la fecha de pago del ciclo.">
          <NativeSelect id="account_id" name="account_id" defaultValue={initial?.account_id ?? accounts[0]?.id}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>

      <fieldset className="flex flex-col gap-3 rounded-lg border p-3">
        <legend className="px-1 text-sm font-medium">¿Cuándo?</legend>
        <NativeSelect name="rule" value={rule} onChange={(ev) => setRule(ev.target.value)} aria-label="Regla de fecha">
          {RULES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </NativeSelect>
        {(rule === "fixed_day" || rule === "yearly") && (
          <div className="grid grid-cols-2 gap-2">
            {rule === "yearly" && (
              <FormField label="Mes" htmlFor="month" error={e.month}>
                <NativeSelect id="month" name="month" defaultValue={String(p.month ?? 7)}>
                  {MONTH_NAMES.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
            )}
            <FormField label="Día" htmlFor="day" error={e.day} hint={rule === "fixed_day" ? "Si el mes no lo tiene, usa el último día." : undefined}>
              <Input id="day" name="day" type="number" min={1} max={31} inputMode="numeric" defaultValue={p.day ?? 1} className={big} />
            </FormField>
            <FormField label="Si cae en día no hábil" htmlFor="adjust" className="col-span-2">
              <NativeSelect id="adjust" name="adjust" defaultValue={p.adjust ?? "none"}>
                <option value="none">Mantener la fecha</option>
                <option value="previous">Mover al día hábil anterior</option>
                <option value="next">Mover al día hábil siguiente</option>
              </NativeSelect>
            </FormField>
          </div>
        )}
        {rule === "weekly" && (
          <NativeSelect name="weekday" defaultValue={String(p.weekday ?? 1)} aria-label="Día de la semana">
            {WEEKDAYS.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </NativeSelect>
        )}
        <FormField label="Desde" htmlFor="start_date" error={e.start_date}>
          <Input id="start_date" name="start_date" type="date" defaultValue={initial?.start_date ?? today} className={big} />
        </FormField>
        <FormField label="Termina" htmlFor="end_mode">
          <NativeSelect id="end_mode" name="end_mode" value={endMode} onChange={(ev) => setEndMode(ev.target.value)}>
            <option value="none">Nunca</option>
            <option value="end_date">En una fecha</option>
            <option value="installments">Después de N cuotas</option>
          </NativeSelect>
        </FormField>
        {endMode === "end_date" && (
          <FormField label="Fecha de fin (inclusive)" htmlFor="end_date" error={e.end_date}>
            <Input id="end_date" name="end_date" type="date" defaultValue={initial?.end_date ?? ""} className={big} />
          </FormField>
        )}
        {endMode === "installments" && (
          <FormField label="Número total de cuotas" htmlFor="installments" error={e.installments} hint="Contadas desde la fecha de inicio.">
            <Input id="installments" name="installments" type="number" min={1} inputMode="numeric" defaultValue={initial?.installments ?? 12} className={big} />
          </FormField>
        )}
      </fieldset>

      {initial && (
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" name="active" defaultChecked={initial.active} className="size-5 accent-primary" />
          Activo (si lo desactivas deja de proyectarse y de generar pendientes)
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
