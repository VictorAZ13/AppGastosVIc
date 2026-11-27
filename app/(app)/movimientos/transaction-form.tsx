"use client";

import { useActionState, useState } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/actions";
import type { AccountRow, CategoryRow, TransactionRow } from "@/lib/db/types";
import { KIND_LABEL } from "@/lib/db/types";
import type { TransactionKind } from "@/lib/finance/types";
import { cn } from "@/lib/utils";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

export function TransactionForm({
  action,
  accounts,
  categories,
  initial,
  defaultAccountId,
  defaultKind = "expense",
  today,
  submitLabel = "Guardar",
}: {
  action: Action;
  accounts: AccountRow[];
  categories: CategoryRow[];
  initial?: TransactionRow;
  defaultAccountId?: string | null;
  defaultKind?: TransactionKind;
  today: string;
  submitLabel?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [kind, setKind] = useState<TransactionKind>(initial?.kind ?? defaultKind);
  const [categoryId, setCategoryId] = useState(initial?.category_id ?? "");
  const e = state.fieldErrors ?? {};
  const cats = categories.filter((c) => c.kind === (kind === "income" ? "income" : "expense"));

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div role="radiogroup" aria-label="Tipo" className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
        {(["expense", "income", "adjustment"] as const).map((k) => (
          <label
            key={k}
            className={cn(
              "cursor-pointer rounded-md py-2 text-center text-sm font-medium text-muted-foreground",
              kind === k && "bg-background text-foreground shadow-sm",
            )}
          >
            <input
              type="radio"
              name="kind"
              value={k}
              checked={kind === k}
              onChange={() => {
                setKind(k);
                setCategoryId("");
              }}
              className="sr-only"
            />
            {KIND_LABEL[k]}
          </label>
        ))}
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <FormField
          label="Monto"
          htmlFor="amount"
          error={e.amount}
          hint={kind === "adjustment" ? "Positivo suma al saldo, negativo resta." : undefined}
        >
          <Input
            id="amount"
            name="amount"
            inputMode="decimal"
            defaultValue={initial?.amount}
            placeholder="0.00"
            required
            autoFocus={!initial}
            className="h-12 text-xl font-semibold tabular-nums"
          />
        </FormField>
        <FormField label="Moneda" htmlFor="currency">
          <NativeSelect id="currency" name="currency" defaultValue={initial?.currency ?? "PEN"} className="h-12 w-24">
            <option value="PEN">S/</option>
            <option value="USD">US$</option>
          </NativeSelect>
        </FormField>
      </div>

      {kind !== "adjustment" && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Categoría</legend>
          <input type="hidden" name="category_id" value={categoryId} />
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {cats.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(c.id === categoryId ? "" : c.id)}
                aria-pressed={c.id === categoryId}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg border p-2 text-xs",
                  c.id === categoryId ? "border-primary bg-primary/5 ring-2 ring-primary/30" : "hover:bg-muted",
                )}
              >
                <CategoryIcon icon={c.icon} color={c.color} />
                <span className="line-clamp-1">{c.name}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Fecha" htmlFor="date" error={e.date}>
          <Input id="date" name="date" type="date" defaultValue={initial?.date ?? today} required className="h-11 text-base" />
        </FormField>
        <FormField label="Cuenta" htmlFor="account_id" error={e.account_id}>
          <NativeSelect
            id="account_id"
            name="account_id"
            defaultValue={initial?.account_id ?? defaultAccountId ?? accounts[0]?.id}
            required
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>

      <FormField label="Nota" htmlFor="note" error={e.note}>
        <Textarea id="note" name="note" defaultValue={initial?.note ?? ""} maxLength={200} rows={2} className="text-base" />
      </FormField>

      {state.error && (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
        {pending ? "Guardando…" : submitLabel}
      </Button>
    </form>
  );
}
