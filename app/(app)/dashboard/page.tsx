import { AlertTriangle, ArrowDownRight, ArrowUpRight, CalendarClock, Plus } from "lucide-react";
import Link from "next/link";
import { BalanceChart } from "@/components/charts/balance-chart";
import { Money } from "@/components/money";
import { MonthSummary, monthLabel } from "@/components/month-summary";
import { PendingList } from "@/components/pending-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { addMonthsYM, diffDays, parts } from "@/lib/dates/localDate";
import { toAccount } from "@/lib/db/mappers";
import { getPending } from "@/lib/db/pending";
import { loadProjection } from "@/lib/db/projection";
import { accountMap, monthTotals, pendingCardDebt } from "@/lib/finance/balance";
import { fromCents, toCents } from "@/lib/finance/money";
import { firstDayBelow } from "@/lib/finance/projection";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Inicio · Mis Finanzas" };

export default async function DashboardPage() {
  const [data, pending] = await Promise.all([
    loadProjection({ months: 2, fixedExpensesAtMonthStart: true }),
    getPending(),
  ]);
  if (!data) return null;
  const { settings, result, today, minBalanceCents, nextIncome } = data;
  const accounts = accountMap(data.accounts.map(toAccount));
  const input = {
    openingBalanceCents: toCents(settings.opening_balance),
    openingDate: settings.opening_date,
    transactions: data.transactions,
    accounts,
    fx: data.fx,
  };
  const cardDebt = pendingCardDebt(input, today);
  const t = parts(today);
  const prev = addMonthsYM(t.year, t.month, -1);
  const thisMonth = monthTotals(data.transactions, accounts, data.fx, today.slice(0, 7));
  const lastMonth = monthTotals(data.transactions, accounts, data.fx, `${prev.year}-${String(prev.month).padStart(2, "0")}`);
  const diff = thisMonth.expenseCents - lastMonth.expenseCents;
  const next30 = result.days.slice(0, 31);
  const below = firstDayBelow(result.days, minBalanceCents);
  const lookups = { scheduled: data.scheduled, expected: data.expected, accounts: data.accounts };
  const current = result.months[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Saldo disponible · {formatDate(today)}</CardDescription>
            <CardTitle>
              <Money amount={fromCents(result.currentBalanceCents)} tone className="text-4xl font-semibold" />
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1 text-sm text-muted-foreground">
            {nextIncome && (
              <p className="flex items-center gap-1.5">
                <CalendarClock className="size-4" />
                Próximo ingreso: {nextIncome.description}{" "}
                <Money amount={fromCents(nextIncome.amountCents)} currency={nextIncome.currency} className="font-medium text-foreground" /> el{" "}
                {formatDate(nextIncome.date)} (en {diffDays(today, nextIncome.date)} días)
              </p>
            )}
            {cardDebt > 0 && (
              <p>
                Por pagar en tarjetas: <Money amount={fromCents(cardDebt)} className="font-medium text-foreground" />
              </p>
            )}
          </CardContent>
        </Card>

        {current && (
          <Card>
            <CardHeader>
              <CardTitle className="capitalize">Consolidado de {monthLabel(current.month)}</CardTitle>
              <CardDescription>Lo que tengo + lo que entra − lo que debo pagar este mes.</CardDescription>
            </CardHeader>
            <CardContent>
              <MonthSummary month={current} events={result.events} lookups={lookups} today={today} isCurrent minBalanceCents={minBalanceCents} />
            </CardContent>
          </Card>
        )}
      </div>

      {below && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100" role="alert">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            Alerta: el {formatDate(below.date)} tu saldo proyectado bajaría a{" "}
            <Money amount={fromCents(below.balanceCents)} className="font-semibold" /> (mínimo: <Money amount={fromCents(minBalanceCents)} />).{" "}
            <Link href="/proyeccion" className="underline">Ver proyección</Link>
          </span>
        </div>
      )}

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
            accounts={data.accounts.filter((a) => !a.archived)}
            debtNames={Object.fromEntries(data.scheduled.map((s) => [s.id, s.description]))}
          />
        </section>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Próximos 30 días</CardTitle>
          <CardDescription>
            Saldo proyectado (gastos fijos al inicio de mes). <Link href="/proyeccion" className="underline">Ver 3, 6 y 12 meses</Link>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BalanceChart data={next30.map((d) => ({ date: d.date, balance: fromCents(d.balanceCents) }))} minBalance={fromCents(minBalanceCents)} height={180} compactAxis />
        </CardContent>
      </Card>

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
        Saldo inicial <Money amount={Number(settings.opening_balance)} /> al {formatDate(settings.opening_date)}.
      </p>
    </div>
  );
}
