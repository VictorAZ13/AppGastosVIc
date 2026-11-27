import Link from "next/link";
import { getSettings, listAccounts, listCategories } from "@/lib/db/queries";
import { QuickExpenseForm } from "./quick-form";

export const metadata = { title: "Gasto rápido · Mis Finanzas" };

export default async function QuickExpensePage() {
  const [settings, accounts, categories] = await Promise.all([
    getSettings(),
    listAccounts(),
    listCategories("expense"),
  ]);
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Gasto rápido</h1>
        <Link href="/movimientos/nuevo" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          Formulario completo
        </Link>
      </div>
      <QuickExpenseForm
        accounts={accounts.filter((a) => a.type !== "cts")}
        categories={categories}
        defaultAccountId={settings?.default_account_id}
      />
    </div>
  );
}
