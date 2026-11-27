import { Plus } from "lucide-react";
import Link from "next/link";
import { Money } from "@/components/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { todayInLima } from "@/lib/dates/localDate";
import { listExpectedIncomes } from "@/lib/db/scheduled";
import { DESTINATION_LABEL, SUBCATEGORY_LABEL, type ExpectedIncomeRow } from "@/lib/db/types";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Ingresos extra · Mis Finanzas" };

export default async function ExtraIncomesPage() {
  const today = todayInLima();
  const all = await listExpectedIncomes();
  const list = (title: string, items: ExpectedIncomeRow[]) =>
    items.length > 0 && (
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-muted-foreground uppercase">{title}</h2>
        <ul className="divide-y rounded-xl border bg-card">
          {items.map((i) => (
            <li key={i.id}>
              <Link href={`/ingresos-extra/${i.id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-muted/50">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{i.description}</p>
                  <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                    {formatDate(i.date)} · {SUBCATEGORY_LABEL[i.subcategory]}
                    {i.destination && <Badge variant="outline">{DESTINATION_LABEL[i.destination]}</Badge>}
                    {i.status === "expected" && !i.include_in_projection && <Badge variant="outline">solo optimista</Badge>}
                    {i.status === "expected" && i.date <= today && <Badge variant="destructive">vencido</Badge>}
                  </p>
                </div>
                <Money amount={Number(i.amount)} currency={i.currency} className={i.status === "discarded" ? "line-through" : "font-semibold"} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Ingresos extra</h1>
          <p className="text-sm text-muted-foreground">Ventas, reembolsos, freelance, regalos.</p>
        </div>
        <Button render={<Link href="/ingresos-extra/nuevo" />} nativeButton={false}>
          <Plus /> Nuevo
        </Button>
      </div>
      {all.length === 0 && <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">Aún no registras ingresos extra.</p>}
      {list("Esperados", all.filter((i) => i.status === "expected"))}
      {list("Recibidos", all.filter((i) => i.status === "received"))}
      {list("Descartados", all.filter((i) => i.status === "discarded"))}
    </div>
  );
}
