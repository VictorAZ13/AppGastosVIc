import { notFound } from "next/navigation";
import { DeleteForm } from "@/components/delete-form";
import { Money } from "@/components/money";
import { todayInLima } from "@/lib/dates/localDate";
import { listExpectedIncomes } from "@/lib/db/scheduled";
import { formatDate } from "@/lib/format";
import { deleteExpectedIncome, updateExpectedIncome } from "../actions";
import { incomeFormData } from "../data";
import { IncomeForm } from "../income-form";

export const metadata = { title: "Ingreso extra · Mis Finanzas" };

export default async function ExtraIncomePage({ params }: PageProps<"/ingresos-extra/[id]">) {
  const { id } = await params;
  const [all, { accounts, debts }] = await Promise.all([listExpectedIncomes(), incomeFormData()]);
  const inc = all.find((i) => i.id === id);
  if (!inc) notFound();
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6">
      <h1 className="text-xl font-semibold">{inc.description}</h1>
      {inc.status === "expected" ? (
        <IncomeForm action={updateExpectedIncome.bind(null, inc.id)} accounts={accounts} debts={debts} initial={inc} today={todayInLima()} />
      ) : (
        <p className="text-sm text-muted-foreground">
          {inc.status === "received" ? "Recibido" : "Descartado"} · <Money amount={Number(inc.amount)} currency={inc.currency} /> ·{" "}
          {formatDate(inc.date)}. {inc.status === "received" && "El movimiento está en Movimientos."}
        </p>
      )}
      <DeleteForm
        action={deleteExpectedIncome.bind(null, inc.id)}
        message="¿Eliminar este registro? Si ya fue recibido, el movimiento se conserva (bórralo aparte si quieres)."
        label="Eliminar"
      />
    </div>
  );
}
