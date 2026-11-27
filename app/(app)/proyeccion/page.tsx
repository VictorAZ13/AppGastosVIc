import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { BalanceChart } from "@/components/charts/balance-chart";
import { Money } from "@/components/money";
import { MonthSummary, monthLabel } from "@/components/month-summary";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { loadProjection } from "@/lib/db/projection";
import { fromCents } from "@/lib/finance/money";
import { firstDayBelow } from "@/lib/finance/projection";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "Proyección · Mis Finanzas" };

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function ProjectionPage({ searchParams }: PageProps<"/proyeccion">) {
  const sp = await searchParams;
  const months = [3, 6, 12].includes(Number(sp.meses)) ? Number(sp.meses) : 6;
  const optimistic = str(sp.escenario) === "optimista";
  const monthStart = str(sp.pago) !== "vencimiento";
  const data = await loadProjection({ months, scenario: optimistic ? "optimistic" : "base", fixedExpensesAtMonthStart: monthStart });
  if (!data) return null;
  const { result, today, minBalanceCents } = data;
  const below = firstDayBelow(result.days, minBalanceCents);
  const lookups = { scheduled: data.scheduled, expected: data.expected, accounts: data.accounts };

  const href = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ meses: String(months), escenario: optimistic ? "optimista" : "base", pago: monthStart ? "inicio" : "vencimiento", ...patch });
    return `/proyeccion?${p}`;
  };
  const pill = (active: boolean) =>
    cn("rounded-md px-3 py-1.5 text-sm", active ? "bg-background font-medium shadow-sm" : "text-muted-foreground");

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Proyección</h1>

      <div className="flex flex-wrap gap-2">
        <div className="flex rounded-lg bg-muted p-1" role="group" aria-label="Horizonte">
          {[3, 6, 12].map((m) => (
            <Link key={m} href={href({ meses: String(m) })} className={pill(m === months)}>
              {m} meses
            </Link>
          ))}
        </div>
        <div className="flex rounded-lg bg-muted p-1" role="group" aria-label="Escenario">
          <Link href={href({ escenario: "base" })} className={pill(!optimistic)}>Base</Link>
          <Link href={href({ escenario: "optimista" })} className={pill(optimistic)}>Optimista</Link>
        </div>
        <div className="flex rounded-lg bg-muted p-1" role="group" aria-label="Fecha de pago de gastos fijos">
          <Link href={href({ pago: "inicio" })} className={pill(monthStart)}>Pago a inicio de mes</Link>
          <Link href={href({ pago: "vencimiento" })} className={pill(!monthStart)}>Al vencimiento</Link>
        </div>
      </div>

      {below && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100" role="alert">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            El {formatDate(below.date)} tu saldo bajaría a <Money amount={fromCents(below.balanceCents)} className="font-semibold" />, por
            debajo de tu mínimo de <Money amount={fromCents(minBalanceCents)} />.
          </span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Saldo proyectado día a día</CardTitle>
          <CardDescription>
            Mínimo del periodo: <Money amount={fromCents(result.min.balanceCents)} tone /> el {formatDate(result.min.date)}.
            {monthStart && " Gastos fijos aplicados el día 1 de cada mes."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BalanceChart
            data={result.days.map((d) => ({ date: d.date, balance: fromCents(d.balanceCents) }))}
            minBalance={fromCents(minBalanceCents)}
            height={280}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Resumen mensual</CardTitle>
          <CardDescription>Gastos variables = promedio de los últimos 3 meses por categoría (<Link href="/proyeccion/variables" className="underline">editar</Link>).</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm tabular-nums">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="py-2 font-medium">Mes</th>
                <th className="py-2 text-right font-medium">Inicio</th>
                <th className="py-2 text-right font-medium">Ingresos</th>
                <th className="py-2 text-right font-medium">Gastos fijos</th>
                <th className="py-2 text-right font-medium">Variables est.</th>
                <th className="py-2 text-right font-medium">Saldo final</th>
              </tr>
            </thead>
            <tbody>
              {result.months.map((m) => (
                <tr key={m.month} className="border-b last:border-0">
                  <td className="py-2 capitalize">{monthLabel(m.month)}</td>
                  <td className="py-2 text-right"><Money amount={fromCents(m.startBalanceCents)} /></td>
                  <td className="py-2 text-right text-emerald-700 dark:text-emerald-400"><Money amount={fromCents(m.incomeCents)} /></td>
                  <td className="py-2 text-right"><Money amount={fromCents(m.fixedExpenseCents)} /></td>
                  <td className="py-2 text-right text-muted-foreground"><Money amount={fromCents(m.variableExpenseCents)} /></td>
                  <td className="py-2 text-right font-semibold"><Money amount={fromCents(m.endBalanceCents)} tone /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Detalle por mes</h2>
        {result.months.map((m, i) => (
          <details key={m.month} open={i < 2} className="rounded-xl border bg-card">
            <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-3">
              <span className="font-medium capitalize">{monthLabel(m.month)}</span>
              <span className="text-sm">
                me quedaría <Money amount={fromCents(m.endBalanceCents)} tone className="font-semibold" />
              </span>
            </summary>
            <div className="border-t px-4 py-3">
              <MonthSummary month={m} events={result.events} lookups={lookups} today={today} isCurrent={i === 0} minBalanceCents={minBalanceCents} />
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}
