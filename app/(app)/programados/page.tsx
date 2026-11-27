import { Plus } from "lucide-react";
import Link from "next/link";
import { CategoryIcon } from "@/components/category-icon";
import { Money } from "@/components/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { describeEnd, describeRule } from "@/lib/dates/describe";
import { todayInLima } from "@/lib/dates/localDate";
import { allOccurrences, isFiniteSchedule, nextOccurrences } from "@/lib/dates/recurrence";
import { getSettings, listAccounts, listCategories } from "@/lib/db/queries";
import { getHolidays, listScheduled, toScheduledItem } from "@/lib/db/scheduled";
import type { ScheduledRow } from "@/lib/db/types";
import { fromCents } from "@/lib/finance/money";
import { amountOn } from "@/lib/finance/scheduled";
import { formatDate } from "@/lib/format";
import { BenefitsForm } from "./benefits-form";

export const metadata = { title: "Programados · Mis Finanzas" };

export default async function ScheduledPage() {
  const today = todayInLima();
  const [rows, holidays, categories, accounts, settings] = await Promise.all([
    listScheduled(true),
    getHolidays(),
    listCategories(undefined, true),
    listAccounts(),
    getSettings(),
  ]);
  const catById = new Map(categories.map((c) => [c.id, c]));
  const accById = new Map(accounts.map((a) => [a.id, a]));
  const salary = rows.find((r) => r.is_salary && r.active);
  const hasGrati = rows.some((r) => r.special === "gratificacion");

  const view = (r: ScheduledRow) => {
    const item = toScheduledItem(r);
    const next = nextOccurrences(item, today, 1, holidays)[0];
    const remaining = isFiniteSchedule(item) ? allOccurrences(item, holidays).filter((o) => o.date >= today).length : null;
    return { r, next, remaining, amount: fromCents(amountOn(item, next?.date ?? today)) };
  };

  const section = (title: string, list: ScheduledRow[]) => (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-muted-foreground uppercase">{title}</h2>
      {list.length === 0 ? (
        <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Nada por aquí todavía.</p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {list.map(view).map(({ r, next, remaining, amount }) => {
            const cat = r.category_id ? catById.get(r.category_id) : undefined;
            const acc = accById.get(r.account_id);
            return (
              <li key={r.id} className={r.active ? "" : "opacity-50"}>
                <Link href={`/programados/${r.id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-muted/50">
                  <CategoryIcon icon={cat?.icon ?? (r.kind === "income" ? "briefcase" : "repeat")} color={cat?.color ?? "#64748b"} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1 truncate font-medium">
                      {r.description}
                      {r.is_salary && <Badge variant="secondary">sueldo</Badge>}
                      {r.special === "cts" && <Badge variant="outline">CTS</Badge>}
                      {!r.active && <Badge variant="outline">inactivo</Badge>}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {describeRule(toScheduledItem(r).rule)} · {acc?.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {next ? `Próximo: ${formatDate(next.date)}` : "Terminado"}
                      {remaining != null && next && ` · quedan ${remaining}`}
                      {remaining == null && ` · ${describeEnd(r)}`}
                    </p>
                  </div>
                  <Money amount={r.kind === "income" ? amount : -amount} currency={r.currency} tone signed className="text-sm font-semibold" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Programados</h1>
        <Button render={<Link href="/programados/nuevo" />} nativeButton={false}>
          <Plus /> Nuevo
        </Button>
      </div>
      {section("Ingresos", rows.filter((r) => r.kind === "income"))}
      {section("Gastos", rows.filter((r) => r.kind === "expense"))}
      {!hasGrati && (
        <Card>
          <CardHeader>
            <CardTitle>Gratificaciones y CTS</CardTitle>
            <CardDescription>Crea los ingresos previstos de julio/diciembre (y CTS de mayo/noviembre).</CardDescription>
          </CardHeader>
          <CardContent>
            <BenefitsForm
              accounts={accounts}
              salary={salary ? fromCents(amountOn(toScheduledItem(salary), today)).toFixed(2) : undefined}
              defaultAccountId={settings?.default_account_id}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
