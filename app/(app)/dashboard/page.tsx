import { ArrowDownRight, ArrowUpRight, Plus } from "lucide-react";
import Link from "next/link";
import { Money } from "@/components/money";
import { PendingList } from "@/components/pending-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { addMonthsYM, parts, todayInLima, ymd } from "@/lib/dates/localDate";
import { getPending } from "@/lib/db/pending";
import { getSettings, listAccounts, listTransactionsSince } from "@/lib/db/queries";
import { listScheduled } from "@/lib/db/scheduled";
import { toAccount, toFx, toTransaction } from "@/lib/db/mappers";
import { accountMap, balanceAt, monthTotals, pendingCardDebt } from "@/lib/finance/balance";
import { fromCents, toCents } from "@/lib/finance/money";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Inicio · Mis Finanzas" };

export default async function DashboardPage() {
  const settings = (await getSettings())!;
  const today = todayInLima();
  const t = parts(today);
  const prev = addMonthsYM(t.year, t.month, -1);
  const prevStart = ymd(prev.year, prev.month, 1);
  const since = prevStart < settings.opening_date ? prevStart : settings.opening_date;

  const [accountRows, txRows, pending, scheduled] = await Promise.all([
    listAccounts(true),
    listTransactionsSince(since),
    getPending(),
    listScheduled(),
  ]);
  const accounts = accountMap(accountRows.map(toAccount));
  const transactions = txRows.map(toTransaction);
  const fx = toFx(settings);
  const input = {
    openingBalanceCents: toCents(settings.opening_balance),
    openingDate: settings.opening_date,
    transactions,
    accounts,
    fx,
  };

  const balance = balanceAt(input, today);
  const cardDebt = pendingCardDebt(input, today);
  const thisMonth = monthTotals(transactions, accounts, fx, today.slice(0, 7));
  const lastMonth = monthTotals(transactions, accounts, fx, prevStart.slice(0, 7));
  const diff = thisMonth.expenseCents - lastMonth.expenseCents;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardDescription>Saldo disponible · {formatDate(today)}</CardDescription>
          <CardTitle>
            <Money amount={fromCents(balance)} tone className="text-4xl font-semibold" />
          </CardTitle>
        </CardHeader>
        {cardDebt > 0 && (
          <CardContent className="text-sm text-muted-foreground">
            Por pagar en tarjetas: <Money amount={fromCents(cardDebt)} className="font-medium text-foreground" />
          </CardContent>
        )}
      </Card>

      {pending.length > 0 && (
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Pendientes de confirmar ({pending.length})</h2>
            {pending.length > 5 && (
              <Link href="/pendientes" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
                Ver todos
              </Link>
            )}
          </div>
          <PendingList
            items={pending.slice(0, 5)}
            accounts={accountRows.filter((a) => !a.archived)}
            debtNames={Object.fromEntries(scheduled.map((s) => [s.id, s.description]))}
          />
        </section>
      )}

      <div className="grid grid-cols-2 gap-4">
        <Card size="sm">
          <CardHeader>
            <CardDescription>Gastos del mes</CardDescription>
            <CardTitle>
              <Money amount={fromCents(thisMonth.expenseCents)} className="text-xl" />
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-1 text-xs text-muted-foreground">
            {diff > 0 ? <ArrowUpRight className="size-3.5 text-red-600" /> : <ArrowDownRight className="size-3.5 text-emerald-600" />}
            <Money amount={fromCents(Math.abs(diff))} /> {diff > 0 ? "más" : "menos"} que el mes pasado
          </CardContent>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardDescription>Ingresos del mes</CardDescription>
            <CardTitle>
              <Money amount={fromCents(thisMonth.incomeCents)} className="text-xl" />
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Mes pasado: <Money amount={fromCents(lastMonth.incomeCents)} />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-2 md:hidden">
        <Button size="lg" className="h-12" render={<Link href="/movimientos/rapido" />} nativeButton={false}>
          <Plus /> Gasto rápido
        </Button>
        <Button size="lg" variant="outline" className="h-12" render={<Link href="/movimientos/nuevo?tipo=ingreso" />} nativeButton={false}>
          <Plus /> Ingreso
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        Saldo inicial <Money amount={Number(settings.opening_balance)} /> al {formatDate(settings.opening_date)}. Próximo
        ingreso y proyección llegan en la Fase 5.
      </p>
    </div>
  );
}
