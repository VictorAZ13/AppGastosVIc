import { todayInLima } from "@/lib/dates/localDate";
import { getSettings } from "@/lib/db/queries";
import { createExpectedIncome } from "../actions";
import { incomeFormData } from "../data";
import { IncomeForm } from "../income-form";

export const metadata = { title: "Nuevo ingreso extra · Mis Finanzas" };

export default async function NewExtraIncomePage() {
  const [{ accounts, debts }, settings] = await Promise.all([incomeFormData(), getSettings()]);
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-4 text-xl font-semibold">Nuevo ingreso extra</h1>
      <IncomeForm action={createExpectedIncome} accounts={accounts} debts={debts} today={todayInLima()} defaultAccountId={settings?.default_account_id} />
    </div>
  );
}
