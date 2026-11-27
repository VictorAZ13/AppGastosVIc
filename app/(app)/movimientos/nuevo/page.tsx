import { todayInLima } from "@/lib/dates/localDate";
import { getSettings, listAccounts, listCategories } from "@/lib/db/queries";
import { createTransaction } from "../actions";
import { TransactionForm } from "../transaction-form";

export const metadata = { title: "Nuevo movimiento · Mis Finanzas" };

export default async function NewTransactionPage({ searchParams }: PageProps<"/movimientos/nuevo">) {
  const { tipo } = await searchParams;
  const [settings, accounts, categories] = await Promise.all([getSettings(), listAccounts(), listCategories()]);
  const kind = tipo === "ingreso" ? "income" : tipo === "ajuste" ? "adjustment" : "expense";
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-4 text-xl font-semibold">Nuevo movimiento</h1>
      <TransactionForm
        action={createTransaction}
        accounts={accounts}
        categories={categories}
        defaultAccountId={settings?.default_account_id}
        defaultKind={kind}
        today={todayInLima()}
      />
    </div>
  );
}
