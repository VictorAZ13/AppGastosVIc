import { toCents, type FxRates } from "@/lib/finance/money";
import type { Account, Transaction } from "@/lib/finance/types";
import type { AccountRow, SettingsRow, TransactionRow } from "./types";

export const toAccount = (r: AccountRow): Account => ({
  id: r.id,
  type: r.type,
  closingDay: r.closing_day,
  paymentDay: r.payment_day,
});

export const toTransaction = (r: TransactionRow): Transaction => ({
  id: r.id,
  date: r.date,
  amountCents: toCents(r.amount),
  currency: r.currency,
  kind: r.kind,
  accountId: r.account_id,
  categoryId: r.category_id,
  scheduledId: r.scheduled_id,
});

export const toFx = (s: SettingsRow): FxRates => ({ usdToPen: Number(s.usd_to_pen) });
