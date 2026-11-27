import type { Currency } from "@/lib/config";
import type { AccountType, TransactionKind } from "@/lib/finance/types";

/** PostgREST devuelve `numeric` como número JSON (o string si excede la precisión de JS). */
export type Numeric = number | string;

/** Filas tal como llegan de Supabase (date → "yyyy-MM-dd"). */
export interface SettingsRow {
  user_id: string;
  opening_balance: Numeric;
  opening_date: string;
  usd_to_pen: Numeric;
  min_balance_alert: Numeric;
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
  estimate_override: Numeric | null;
  archived: boolean;
  sort: number;
}

export interface TransactionRow {
  id: string;
  date: string;
  kind: TransactionKind;
  amount: Numeric;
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

export interface ScheduledRow {
  id: string;
  kind: "income" | "expense";
  description: string;
  amount: Numeric;
  currency: Currency;
  category_id: string | null;
  account_id: string;
  rule: string;
  params: Record<string, unknown>;
  start_date: string;
  end_date: string | null;
  installments: number | null;
  is_salary: boolean;
  special: "gratificacion" | "cts" | null;
  active: boolean;
  salary_history?: { effective_from: string; amount: Numeric }[];
}

export type IncomeSubcategory = "venta" | "reembolso" | "freelance" | "regalo" | "otro";

export interface ExpectedIncomeRow {
  id: string;
  description: string;
  amount: Numeric;
  currency: Currency;
  date: string;
  account_id: string;
  subcategory: IncomeSubcategory;
  note: string | null;
  status: "expected" | "received" | "discarded";
  include_in_projection: boolean;
  destination: "debt" | "savings" | "free" | null;
  destination_scheduled_id: string | null;
  created_at: string;
}

export const SUBCATEGORY_LABEL: Record<IncomeSubcategory, string> = {
  venta: "Venta",
  reembolso: "Reembolso",
  freelance: "Freelance",
  regalo: "Regalo",
  otro: "Otro",
};

/** Categoría por defecto (por nombre) al registrar un ingreso excepcional. */
export const SUBCATEGORY_CATEGORY: Record<IncomeSubcategory, string> = {
  venta: "Ventas",
  reembolso: "Reembolsos",
  freelance: "Freelance",
  regalo: "Otros ingresos",
  otro: "Otros ingresos",
};

export const DESTINATION_LABEL = { debt: "Pagar deuda", savings: "Colchón / ahorro", free: "Libre" } as const;
