"use client";

import { CalendarClock, Check, SkipForward, X } from "lucide-react";
import { useActionState, useState } from "react";
import { confirmOccurrence, discardExpectedIncome, receiveExpectedIncome, rescheduleExpectedIncome, skipOccurrence } from "@/app/(app)/pendientes/actions";
import { Money } from "@/components/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { FormState } from "@/lib/actions";
import type { PendingEntry } from "@/lib/db/pending";
import type { AccountRow } from "@/lib/db/types";
import { formatDate } from "@/lib/format";

type Acc = Pick<AccountRow, "id" | "name" | "type">;

function AccountSelect({ accounts, defaultValue }: { accounts: Acc[]; defaultValue: string }) {
  return (
    <NativeSelect name="account_id" defaultValue={defaultValue} aria-label="Cuenta" className="md:h-11 md:text-base">
      {accounts.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name}
        </option>
      ))}
    </NativeSelect>
  );
}

function ScheduledPending({ p, accounts }: { p: Extract<PendingEntry, { type: "scheduled" }>; accounts: Acc[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(confirmOccurrence, {});
  const s = p.scheduled;
  const income = s.kind === "income";
  if (state.ok) return null;
  return (
    <li className="flex flex-col gap-3 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">{s.description}</p>
          <p className="text-xs text-muted-foreground">
            {formatDate(p.occurrenceDate)}
            {s.installments != null && ` · cuota ${p.index} de ${s.installments}`}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Money amount={income ? p.amount : -p.amount} currency={s.currency} tone signed className="font-semibold" />
          {s.special === "cts" && <Badge variant="outline">CTS · informativo</Badge>}
          {s.special === "gratificacion" && <Badge variant="outline">estimado</Badge>}
        </div>
      </div>
      <form action={action} className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
        <input type="hidden" name="scheduled_id" value={s.id} />
        <input type="hidden" name="occurrence_date" value={p.occurrenceDate} />
        <Input name="amount" defaultValue={p.amount.toFixed(2)} inputMode="decimal" aria-label="Monto real" className="h-11 text-base tabular-nums" />
        <Input name="date" type="date" defaultValue={p.occurrenceDate} aria-label="Fecha real" className="h-11 text-base" />
        <div className="col-span-2 sm:col-span-1">
          <AccountSelect accounts={accounts} defaultValue={s.account_id} />
        </div>
        <div className="col-span-2 flex gap-2 sm:col-span-1">
          <Button type="submit" className="h-11 flex-1" disabled={pending}>
            <Check /> Confirmar
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={pending}
            onClick={() => skipOccurrence(s.id, p.occurrenceDate)}
            aria-label="Omitir"
          >
            <SkipForward /> <span className="sm:hidden">Omitir</span>
          </Button>
        </div>
      </form>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state.fieldErrors?.amount && <p className="text-sm text-destructive">{state.fieldErrors.amount}</p>}
    </li>
  );
}

function ExpectedPending({
  p,
  accounts,
  debtName,
}: {
  p: Extract<PendingEntry, { type: "expected" }>;
  accounts: Acc[];
  debtName?: string;
}) {
  const inc = p.income;
  const [state, action, pending] = useActionState<FormState, FormData>(receiveExpectedIncome.bind(null, inc.id), {});
  const [rState, rAction] = useActionState<FormState, FormData>(rescheduleExpectedIncome.bind(null, inc.id), {});
  const [mode, setMode] = useState<"receive" | "reschedule">("receive");
  const [prepay, setPrepay] = useState("none");
  if (state.ok) return <li className="p-3 text-sm text-emerald-700 dark:text-emerald-400">{state.message}</li>;
  if (rState.ok) return null;
  return (
    <li className="flex flex-col gap-3 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">{inc.description}</p>
          <p className="text-xs text-muted-foreground">
            Esperado el {formatDate(inc.date)} · ingreso extra
            {debtName && ` · destino: ${debtName}`}
          </p>
        </div>
        <Money amount={Number(inc.amount)} currency={inc.currency} tone signed className="font-semibold" />
      </div>
      {mode === "receive" ? (
        <form action={action} className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Input name="amount" defaultValue={Number(inc.amount).toFixed(2)} inputMode="decimal" aria-label="Monto recibido" className="h-11 text-base" />
            <Input name="date" type="date" defaultValue={inc.date} aria-label="Fecha" className="h-11 text-base" />
            <div className="col-span-2 sm:col-span-1">
              <AccountSelect accounts={accounts} defaultValue={inc.account_id} />
            </div>
          </div>
          {debtName && (
            <div className="grid grid-cols-2 gap-2">
              <NativeSelect name="prepay" value={prepay} onChange={(e) => setPrepay(e.target.value)} aria-label="Aplicar a la deuda">
                <option value="none">No tocar la deuda</option>
                <option value="all">Cancelar el total</option>
                <option value="count">Adelantar cuotas</option>
              </NativeSelect>
              {prepay === "count" && <Input name="prepay_count" type="number" min={1} defaultValue={1} aria-label="Cuotas" className="h-11 text-base" />}
            </div>
          )}
          <div className="flex gap-2">
            <Button type="submit" className="h-11 flex-1" disabled={pending}>
              <Check /> Recibido
            </Button>
            <Button type="button" variant="outline" className="h-11" onClick={() => setMode("reschedule")} aria-label="Cambiar fecha">
              <CalendarClock />
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => window.confirm("¿Descartar este ingreso esperado?") && discardExpectedIncome(inc.id)}
              aria-label="Descartar"
            >
              <X />
            </Button>
          </div>
        </form>
      ) : (
        <form action={rAction} className="flex gap-2">
          <Input name="date" type="date" defaultValue={inc.date} aria-label="Nueva fecha" className="h-11 flex-1 text-base" />
          <Button type="submit" className="h-11">Guardar fecha</Button>
          <Button type="button" variant="ghost" className="h-11" onClick={() => setMode("receive")}>
            Volver
          </Button>
        </form>
      )}
      {(state.error || rState.fieldErrors?.date) && <p className="text-sm text-destructive">{state.error ?? rState.fieldErrors?.date}</p>}
    </li>
  );
}

export function PendingList({
  items,
  accounts,
  debtNames = {},
}: {
  items: PendingEntry[];
  accounts: Acc[];
  debtNames?: Record<string, string>;
}) {
  if (items.length === 0) return null;
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {items.map((p) =>
        p.type === "scheduled" ? (
          <ScheduledPending key={p.key} p={p} accounts={accounts} />
        ) : (
          <ExpectedPending
            key={p.key}
            p={p}
            accounts={accounts}
            debtName={p.income.destination === "debt" && p.income.destination_scheduled_id ? debtNames[p.income.destination_scheduled_id] : undefined}
          />
        ),
      )}
    </ul>
  );
}
