import { notFound } from "next/navigation";
import { DeleteForm } from "@/components/delete-form";
import { Money } from "@/components/money";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { describeEnd, describeRule } from "@/lib/dates/describe";
import { todayInLima } from "@/lib/dates/localDate";
import { allOccurrences, isFiniteSchedule, nextOccurrences } from "@/lib/dates/recurrence";
import { listAccounts, listCategories } from "@/lib/db/queries";
import { getHandledOccurrences, getHolidays, getScheduled, listConfirmations, toScheduledItem } from "@/lib/db/scheduled";
import { liquidityDate } from "@/lib/finance/balance";
import { fromCents } from "@/lib/finance/money";
import { amountOn, occurrenceKey } from "@/lib/finance/scheduled";
import { toAccount } from "@/lib/db/mappers";
import { formatDate, formatMoney } from "@/lib/format";
import { addAmountChange, deleteAmountChange, deleteScheduled, prepay, updateScheduled } from "../actions";
import { ScheduledForm } from "../scheduled-form";
import { AmountChangeForm, PrepayForm } from "./detail-forms";

export const metadata = { title: "Programado · Mis Finanzas" };

export default async function ScheduledDetailPage({ params }: PageProps<"/programados/[id]">) {
  const { id } = await params;
  const today = todayInLima();
  const [row, holidays, accounts, categories, handled, confirmations] = await Promise.all([
    getScheduled(id),
    getHolidays(),
    listAccounts(true),
    listCategories(),
    getHandledOccurrences(),
    listConfirmations(id),
  ]);
  if (!row) notFound();
  const item = toScheduledItem(row);
  const account = accounts.find((a) => a.id === row.account_id);
  const next = nextOccurrences(item, today, 12, holidays);
  const finite = isFiniteSchedule(item);
  const future = finite ? allOccurrences(item, holidays).filter((o) => o.date > today) : [];
  const history = [...(row.salary_history ?? [])].sort((a, b) => b.effective_from.localeCompare(a.effective_from));
  const liquid = accounts.filter((a) => (a.type === "bank" || a.type === "cash") && !a.archived);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{row.description}</h1>
        <p className="text-sm text-muted-foreground">
          {describeRule(item.rule)} · desde {formatDate(row.start_date)} · {describeEnd(row)} · {account?.name}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Próximas ocurrencias</CardTitle>
          {account?.type === "credit_card" && (
            <CardDescription>En tarjeta: afecta tu saldo en la fecha de pago del ciclo.</CardDescription>
          )}
        </CardHeader>
        <CardContent>
          {next.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay más ocurrencias.</p>
          ) : (
            <ol className="divide-y text-sm">
              {next.map((o) => {
                const pay = account ? liquidityDate(o.date, toAccount(account)) : o.date;
                const amount = fromCents(amountOn(item, o.date));
                return (
                  <li key={o.date} className="flex items-center justify-between gap-2 py-2">
                    <span>
                      {formatDate(o.date)}
                      {row.installments != null && <span className="text-muted-foreground"> · cuota {o.index}/{row.installments}</span>}
                      {pay && pay !== o.date && <span className="text-muted-foreground"> · paga {formatDate(pay)}</span>}
                      {handled.has(occurrenceKey(row.id, o.date)) && <span className="text-muted-foreground"> · ✓</span>}
                    </span>
                    <Money amount={row.kind === "income" ? amount : -amount} currency={row.currency} tone />
                  </li>
                );
              })}
            </ol>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cambios de monto</CardTitle>
          <CardDescription>
            Monto base {formatMoney(Number(row.amount), row.currency)}. Agrega un cambio si el monto varía desde una fecha (p. ej. aumento de sueldo).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {history.length > 0 && (
            <ul className="divide-y text-sm">
              {history.map((h) => (
                <li key={h.effective_from} className="flex items-center justify-between py-2">
                  <span>Desde {formatDate(h.effective_from)}</span>
                  <span className="flex items-center gap-2">
                    <Money amount={Number(h.amount)} currency={row.currency} />
                    <form action={deleteAmountChange.bind(null, row.id, h.effective_from)}>
                      <Button type="submit" variant="ghost" size="xs" aria-label="Eliminar cambio">✕</Button>
                    </form>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <AmountChangeForm action={addAmountChange.bind(null, row.id)} today={today} />
        </CardContent>
      </Card>

      {row.kind === "expense" && finite && future.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Adelantar o cancelar</CardTitle>
          </CardHeader>
          <CardContent>
            <PrepayForm
              action={prepay.bind(null, row.id)}
              remaining={future.length}
              installmentAmount={formatMoney(fromCents(amountOn(item, future[0].date)), row.currency)}
              accounts={liquid}
              defaultAccountId={liquid.find((a) => a.id === row.account_id)?.id ?? liquid[0]?.id ?? row.account_id}
            />
          </CardContent>
        </Card>
      )}

      {confirmations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Confirmados</CardTitle>
            <CardDescription>Monto real vs. estimado.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {confirmations.map((c) => {
                const diff = c.estimated_amount != null ? Number(c.amount) - Number(c.estimated_amount) : 0;
                return (
                  <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                    <span>{formatDate(c.occurrence_date)}</span>
                    <span className="flex items-center gap-2">
                      <Money amount={Number(c.amount)} currency={c.currency} />
                      {Math.abs(diff) >= 0.01 && (
                        <span className={diff > 0 ? "text-xs text-emerald-600" : "text-xs text-red-600"}>
                          ({diff > 0 ? "+" : ""}
                          {formatMoney(diff, c.currency)} vs estimado)
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Editar</CardTitle>
          <CardDescription>
            Cambiar la regla o la fecha de inicio puede hacer que aparezcan pendientes nuevos (los ya confirmados se mantienen por fecha).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ScheduledForm
            action={updateScheduled.bind(null, row.id)}
            accounts={accounts.filter((a) => !a.archived || a.id === row.account_id)}
            categories={categories}
            initial={row}
            today={today}
          />
        </CardContent>
      </Card>

      <DeleteForm
        action={deleteScheduled.bind(null, row.id)}
        message={`¿Eliminar "${row.description}"? Los movimientos ya confirmados se conservan.`}
        label="Eliminar programado"
      />
    </div>
  );
}
