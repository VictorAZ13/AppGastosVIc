import Link from "next/link";
import { Money } from "@/components/money";
import { MONTH_NAMES } from "@/lib/dates/describe";
import type { AccountRow, ExpectedIncomeRow, ScheduledRow } from "@/lib/db/types";
import { fromCents } from "@/lib/finance/money";
import type { ProjectionEvent, ProjectionMonth } from "@/lib/finance/projection";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface SummaryLookups {
  scheduled: ScheduledRow[];
  expected: ExpectedIncomeRow[];
  accounts: AccountRow[];
}

export function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

function eventLabel(e: ProjectionEvent, l: SummaryLookups): string {
  if (e.source === "scheduled") return l.scheduled.find((s) => s.id === e.sourceId)?.description ?? "Programado";
  if (e.source === "expected") return l.expected.find((x) => x.id === e.sourceId)?.description ?? "Ingreso esperado";
  if (e.source === "card") return `Pago ${l.accounts.find((a) => a.id === e.sourceId)?.name ?? "tarjeta"} (compras)`;
  return "Movimiento con fecha futura";
}

function Line({
  label,
  amount,
  sign,
  strong,
  muted,
}: {
  label: React.ReactNode;
  amount: number;
  sign?: "+" | "−";
  strong?: boolean;
  muted?: boolean;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3 py-1", strong && "font-semibold", muted && "text-muted-foreground")}>
      <span className="min-w-0">{label}</span>
      <span className="tabular-nums whitespace-nowrap">
        {sign && <span className="mr-1 text-muted-foreground">{sign}</span>}
        <Money amount={amount} />
      </span>
    </div>
  );
}

function Detail({ items, lookups, today }: { items: ProjectionEvent[]; lookups: SummaryLookups; today: string }) {
  if (items.length === 0) return null;
  return (
    <ul className="mb-1 ml-3 border-l pl-3 text-xs text-muted-foreground">
      {items.map((e, i) => (
        <li key={`${e.sourceId}-${e.originalDate}-${i}`} className="flex justify-between gap-2 py-0.5">
          <span className="min-w-0 truncate">
            {eventLabel(e, lookups)} · {formatDate(e.originalDate)}
            {e.originalDate < today && e.source !== "card" && " (pendiente)"}
            {e.date !== e.originalDate && e.date !== today && ` → ${formatDate(e.date)}`}
          </span>
          <Money amount={fromCents(e.amountCents)} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Consolidado del mes: lo que tengo + lo que entra − lo que tengo que pagar = lo que me queda.
 * No depende del día exacto de cada pago dentro del mes.
 */
export function MonthSummary({
  month,
  events,
  lookups,
  today,
  isCurrent,
  minBalanceCents,
}: {
  month: ProjectionMonth;
  events: ProjectionEvent[];
  lookups: SummaryLookups;
  today: string;
  isCurrent: boolean;
  minBalanceCents: number;
}) {
  const mine = events.filter((e) => e.date.startsWith(month.month));
  const sum = (list: ProjectionEvent[]) => list.reduce((acc, e) => acc + e.amountCents, 0);
  const incomes = mine.filter((e) => e.bucket === "income");
  const fixed = mine.filter((e) => e.bucket === "fixed" && e.source !== "card");
  const cards = mine.filter((e) => e.source === "card" && e.bucket !== "income");
  const others = mine.filter((e) => e.bucket === "variable" && e.source === "confirmed");
  const fixedTotal = sum(fixed);
  const cardTotal = sum(cards);
  const otherVariable = sum(others);
  // Lo que queda de gasto variable es solo el estimado (tarjetas y movimientos futuros ya están arriba).
  const estimatedVariable = month.variableExpenseCents - otherVariable - sum(cards.filter((e) => e.bucket === "variable"));
  const beforeVariable = month.startBalanceCents + month.incomeCents - fixedTotal - cardTotal - otherVariable;
  const end = month.endBalanceCents;

  return (
    <div className="text-sm">
      <Line label={isCurrent ? "Tengo hoy" : `Saldo al iniciar ${monthLabel(month.month).split(" ")[0]}`} amount={fromCents(month.startBalanceCents)} />
      <Line label="Ingresos del mes" amount={fromCents(month.incomeCents)} sign="+" />
      <Detail items={incomes} lookups={lookups} today={today} />
      <Line label="Gastos fijos y cuotas" amount={fromCents(fixedTotal)} sign="−" />
      <Detail items={fixed} lookups={lookups} today={today} />
      {cardTotal > 0 && (
        <>
          <Line label="Pagos de tarjeta" amount={fromCents(cardTotal)} sign="−" />
          <Detail items={cards} lookups={lookups} today={today} />
        </>
      )}
      {otherVariable > 0 && <Line label="Otros movimientos programados a futuro" amount={fromCents(otherVariable)} sign="−" />}
      <div className="my-1 border-t" />
      <Line label="Me queda (antes de gastos variables)" amount={fromCents(beforeVariable)} strong />
      <Line
        label={
          <>
            Gastos variables estimados{" "}
            <Link href="/proyeccion/variables" className="text-xs underline underline-offset-2">
              editar
            </Link>
          </>
        }
        amount={fromCents(Math.max(0, estimatedVariable))}
        sign="−"
        muted
      />
      <div className="my-1 border-t" />
      <div className="flex items-baseline justify-between gap-3 pt-1">
        <span className="font-semibold">Me quedaría a fin de mes</span>
        <Money amount={fromCents(end)} tone className={cn("text-lg font-semibold", end < minBalanceCents && "underline decoration-red-500 decoration-2 underline-offset-4")} />
      </div>
    </div>
  );
}
