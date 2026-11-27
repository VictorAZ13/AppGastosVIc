import { toHolidaySet } from "@/lib/dates/businessDays";
import { PERU_HOLIDAYS_SEED } from "@/lib/dates/holidays-pe";
import { accountMap } from "@/lib/finance/balance";
import type { Account } from "@/lib/finance/types";

export const holidays = toHolidaySet(PERU_HOLIDAYS_SEED.map((h) => h.date));
export const fx = { usdToPen: 3.75 };

export const ACCOUNTS: Account[] = [
  { id: "bank", type: "bank" },
  { id: "cash", type: "cash" },
  { id: "visa", type: "credit_card", closingDay: 20, paymentDay: 5 },
  { id: "cts", type: "cts" },
];
export const accounts = accountMap(ACCOUNTS);
