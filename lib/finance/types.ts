import type { Currency } from "@/lib/config";
import type { ISODate } from "@/lib/dates/localDate";
import type { Schedule } from "@/lib/dates/recurrence";
import type { Cents } from "./money";

/** cts: cuenta informativa, nunca suma a la liquidez. */
export type AccountType = "cash" | "bank" | "credit_card" | "cts";

export interface Account {
  id: string;
  type: AccountType;
  /** Solo tarjetas. */
  closingDay?: number | null;
  paymentDay?: number | null;
}

/** income/expense: monto positivo. adjustment: monto con signo (cuadre con el banco). */
export type TransactionKind = "income" | "expense" | "adjustment";

export interface Transaction {
  id?: string;
  date: ISODate;
  amountCents: Cents;
  currency: Currency;
  kind: TransactionKind;
  accountId: string;
  categoryId?: string | null;
  /** Si viene de confirmar un programado. */
  scheduledId?: string | null;
}

export interface AmountChange {
  effectiveFrom: ISODate;
  amountCents: Cents;
}

export interface ScheduledItem extends Schedule {
  id: string;
  kind: "income" | "expense";
  amountCents: Cents;
  currency: Currency;
  accountId: string;
  categoryId?: string | null;
  description?: string;
  /** Cambios de monto desde una fecha (p. ej. historial de sueldo). */
  amountHistory?: AmountChange[];
}

/** Ingreso excepcional puntual aún no recibido. */
export interface ExpectedIncome {
  id: string;
  date: ISODate;
  amountCents: Cents;
  currency: Currency;
  accountId: string;
  includeInProjection: boolean;
}

export const UNCATEGORIZED = "__none__";
