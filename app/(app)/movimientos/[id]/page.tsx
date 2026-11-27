import { notFound } from "next/navigation";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { todayInLima } from "@/lib/dates/localDate";
import { getTransaction, listAccounts, listCategories } from "@/lib/db/queries";
import { formatDate } from "@/lib/format";
import { deleteTransaction, updateTransaction } from "../actions";
import { TransactionForm } from "../transaction-form";

export const metadata = { title: "Editar movimiento · Mis Finanzas" };

export default async function EditTransactionPage({ params }: PageProps<"/movimientos/[id]">) {
  const { id } = await params;
  const [tx, accounts, categories] = await Promise.all([
    getTransaction(id),
    listAccounts(true),
    listCategories(undefined, true),
  ]);
  if (!tx) notFound();

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Editar movimiento</h1>
        {tx.scheduled_id && tx.occurrence_date && (
          <p className="text-sm text-muted-foreground">
            Confirmado desde un programado (ocurrencia del {formatDate(tx.occurrence_date)}).
          </p>
        )}
      </div>
      <TransactionForm
        action={updateTransaction.bind(null, tx.id)}
        accounts={accounts}
        categories={categories}
        initial={tx}
        today={todayInLima()}
        submitLabel="Guardar cambios"
      />
      <form action={deleteTransaction.bind(null, tx.id)} className="border-t pt-4">
        <ConfirmSubmit message="¿Eliminar este movimiento?" className="w-full">
          Eliminar movimiento
        </ConfirmSubmit>
      </form>
    </div>
  );
}
