import { PendingList } from "@/components/pending-list";
import { Card, CardContent } from "@/components/ui/card";
import { getPending } from "@/lib/db/pending";
import { listAccounts } from "@/lib/db/queries";
import { listScheduled } from "@/lib/db/scheduled";

export const metadata = { title: "Pendientes · Mis Finanzas" };

export default async function PendingPage() {
  const [items, accounts, scheduled] = await Promise.all([getPending(), listAccounts(), listScheduled()]);
  const debtNames = Object.fromEntries(scheduled.map((s) => [s.id, s.description]));
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Pendientes de confirmar</h1>
        <p className="text-sm text-muted-foreground">
          Programados cuya fecha ya llegó e ingresos esperados. Confirma con el monto real u omítelos.
        </p>
      </div>
      {items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">Todo al día. No hay pendientes.</CardContent>
        </Card>
      ) : (
        <PendingList items={items} accounts={accounts} debtNames={debtNames} />
      )}
    </div>
  );
}
