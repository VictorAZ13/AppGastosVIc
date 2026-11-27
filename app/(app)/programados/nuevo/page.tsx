import { todayInLima } from "@/lib/dates/localDate";
import { listAccounts, listCategories } from "@/lib/db/queries";
import { createScheduled } from "../actions";
import { ScheduledForm } from "../scheduled-form";

export const metadata = { title: "Nuevo programado · Mis Finanzas" };

export default async function NewScheduledPage() {
  const [accounts, categories] = await Promise.all([listAccounts(), listCategories()]);
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-4 text-xl font-semibold">Nuevo programado</h1>
      <ScheduledForm action={createScheduled} accounts={accounts} categories={categories} today={todayInLima()} />
    </div>
  );
}
