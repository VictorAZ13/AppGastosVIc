import "server-only";
import { listAccounts } from "@/lib/db/queries";
import { listScheduled } from "@/lib/db/scheduled";

/** Cuentas líquidas y deudas en cuotas para los formularios de ingresos extra. */
export async function incomeFormData() {
  const [accounts, scheduled] = await Promise.all([listAccounts(), listScheduled()]);
  return {
    accounts: accounts.filter((a) => a.type === "bank" || a.type === "cash"),
    debts: scheduled
      .filter((s) => s.kind === "expense" && (s.installments != null || s.end_date))
      .map((s) => ({ id: s.id, description: s.description })),
  };
}
