"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/category-icon";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { AccountRow, CategoryRow } from "@/lib/db/types";
import { quickExpense, type QuickState } from "../actions";

/**
 * Gasto rápido: 1) escribir el monto, 2) tocar la categoría → se guarda.
 * Cada botón de categoría es un submit con su id.
 */
export function QuickExpenseForm({
  accounts,
  categories,
  defaultAccountId,
}: {
  accounts: AccountRow[];
  categories: CategoryRow[];
  defaultAccountId?: string | null;
}) {
  const [state, action, pending] = useActionState<QuickState, FormData>(quickExpense, {});
  const amountRef = useRef<HTMLInputElement>(null);
  const lastN = useRef(0);

  useEffect(() => {
    if (state.n && state.n !== lastN.current && state.saved) {
      lastN.current = state.n;
      toast.success(state.saved);
      amountRef.current?.focus();
    }
  }, [state]);

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex items-center gap-2 rounded-xl border bg-card p-3">
        <NativeSelect name="currency" defaultValue="PEN" aria-label="Moneda" className="h-14 w-20 border-0 text-lg">
          <option value="PEN">S/</option>
          <option value="USD">US$</option>
        </NativeSelect>
        <Input
          ref={amountRef}
          name="amount"
          inputMode="decimal"
          placeholder="0.00"
          autoFocus
          required
          aria-label="Monto"
          aria-invalid={Boolean(state.fieldErrors?.amount)}
          className="h-14 border-0 text-3xl font-semibold tabular-nums shadow-none focus-visible:ring-0"
        />
      </div>
      {state.fieldErrors?.amount && <p className="-mt-2 text-sm text-destructive">{state.fieldErrors.amount}</p>}

      <Input name="note" placeholder="Nota (opcional)" maxLength={200} className="h-11 text-base" />

      <NativeSelect name="account_id" defaultValue={defaultAccountId ?? accounts[0]?.id} aria-label="Cuenta">
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </NativeSelect>

      <p className="text-sm text-muted-foreground">Toca la categoría para guardar:</p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {categories.map((c) => (
          <button
            key={c.id}
            type="submit"
            name="category_id"
            value={c.id}
            disabled={pending}
            className="flex flex-col items-center gap-1.5 rounded-xl border bg-card p-3 text-xs active:scale-95 active:bg-muted disabled:opacity-50"
          >
            <CategoryIcon icon={c.icon} color={c.color} size="lg" />
            <span className="line-clamp-1">{c.name}</span>
          </button>
        ))}
      </div>
      {state.error && !state.fieldErrors?.amount && (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
