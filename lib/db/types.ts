import type { Currency } from "@/lib/config";
import type { AccountType, TransactionKind } from "@/lib/finance/types";

/** Filas tal como llegan de Supabase (numeric → string, date → "yyyy-MM-dd"). */
export interface SettingsRow {
  user_id: string;
  opening_balance: string;
  opening_date: string;
  usd_to_pen: string;
  min_balance_alert: string;
  default_account_id: string | null;
}

export interface AccountRow {
  id: string;
  name: string;
  type: AccountType;
  closing_day: number | null;
  payment_day: number | null;
  archived: boolean;
  sort: number;
}

export type CategoryKind = "expense" | "income";

export interface CategoryRow {
  id: string;
  name: string;
  kind: CategoryKind;
  color: string;
  icon: string;
  estimate_override: string | null;
  archived: boolean;
  sort: number;
}

export interface TransactionRow {
  id: string;
  date: string;
  kind: TransactionKind;
  amount: string;
  currency: Currency;
  category_id: string | null;
  account_id: string;
  note: string | null;
  scheduled_id: string | null;
  occurrence_date: string | null;
  created_at: string;
}

export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  bank: "Banco",
  cash: "Efectivo",
  credit_card: "Tarjeta de crédito",
  cts: "CTS (informativa)",
};

export const KIND_LABEL: Record<TransactionKind, string> = {
  expense: "Gasto",
  income: "Ingreso",
  adjustment: "Ajuste",
};
