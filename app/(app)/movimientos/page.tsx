import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import Link from "next/link";
import { CategoryIcon } from "@/components/category-icon";
import { Money } from "@/components/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { addMonthsYM, isISODate, lastDayOfMonth, parts, todayInLima, ymd } from "@/lib/dates/localDate";
import { getSettings, listAccounts, listCategories, listTransactions } from "@/lib/db/queries";
import { toFx } from "@/lib/db/mappers";
import { KIND_LABEL, type TransactionRow } from "@/lib/db/types";
import { fromCents, toCents, toPEN } from "@/lib/finance/money";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Movimientos · Mis Finanzas" };

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function TransactionsPage({ searchParams }: PageProps<"/movimientos">) {
  const sp = await searchParams;
  const today = todayInLima();
  const mesParam = str(sp.mes);
  const base = /^\d{4}-\d{2}$/.test(mesParam) ? parts(`${mesParam}-01`) : parts(today);
  const customRange = isISODate(str(sp.desde)) || isISODate(str(sp.hasta));
  const from = customRange ? str(sp.desde) || undefined : ymd(base.year, base.month, 1);
  const to = customRange ? str(sp.hasta) || undefined : lastDayOfMonth(base.year, base.month);
  const filters = {
    from,
    to,
    categoryId: str(sp.categoria) || undefined,
    accountId: str(sp.cuenta) || undefined,
    kind: str(sp.tipo) || undefined,
    q: str(sp.q).trim() || undefined,
  };

  const [settings, accounts, categories, txs] = await Promise.all([
    getSettings(),
    listAccounts(true),
    listCategories(undefined, true),
    listTransactions(filters),
  ]);
  const fx = settings ? toFx(settings) : { usdToPen: 3.75 };
  const accById = new Map(accounts.map((a) => [a.id, a]));
  const catById = new Map(categories.map((c) => [c.id, c]));

  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (accById.get(t.account_id)?.type === "cts" || t.kind === "adjustment") continue;
    const pen = toPEN(toCents(t.amount), t.currency, fx);
    if (t.kind === "income") income += pen;
    else expense += pen;
  }

  const groups = new Map<string, TransactionRow[]>();
  for (const t of txs) groups.set(t.date, [...(groups.get(t.date) ?? []), t]);

  const prev = addMonthsYM(base.year, base.month, -1);
  const next = addMonthsYM(base.year, base.month, 1);
  const monthHref = (y: number, m: number) => {
    const p = new URLSearchParams();
    p.set("mes", `${y}-${String(m).padStart(2, "0")}`);
    for (const k of ["categoria", "cuenta", "tipo", "q"]) if (str(sp[k])) p.set(k, str(sp[k]));
    return `/movimientos?${p}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Movimientos</h1>
        <Button render={<Link href="/movimientos/nuevo" />} nativeButton={false}>
          <Plus /> Nuevo
        </Button>
      </div>

      {!customRange && (
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="icon" render={<Link href={monthHref(prev.year, prev.month)} aria-label="Mes anterior" />} nativeButton={false}>
            <ChevronLeft />
          </Button>
          <span className="font-medium capitalize">
            {MONTHS[base.month - 1]} {base.year}
          </span>
          <Button variant="ghost" size="icon" render={<Link href={monthHref(next.year, next.month)} aria-label="Mes siguiente" />} nativeButton={false}>
            <ChevronRight />
          </Button>
        </div>
      )}

      <form className="grid grid-cols-2 gap-2 md:grid-cols-6" action="/movimientos">
        {!customRange && mesParam && <input type="hidden" name="mes" value={mesParam} />}
        <div className="relative col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={str(sp.q)} placeholder="Buscar en notas" className="h-11 pl-9 text-base md:h-9 md:text-sm" />
        </div>
        <NativeSelect name="categoria" defaultValue={str(sp.categoria)} aria-label="Categoría">
          <option value="">Categoría</option>
          <option value="none">Sin categoría</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect name="cuenta" defaultValue={str(sp.cuenta)} aria-label="Cuenta">
          <option value="">Cuenta</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect name="tipo" defaultValue={str(sp.tipo)} aria-label="Tipo">
          <option value="">Tipo</option>
          <option value="expense">Gastos</option>
          <option value="income">Ingresos</option>
          <option value="adjustment">Ajustes</option>
        </NativeSelect>
        <Button type="submit" variant="secondary" className="h-11 md:h-9">
          Filtrar
        </Button>
        <details className="col-span-2 md:col-span-6" open={customRange}>
          <summary className="cursor-pointer text-sm text-muted-foreground">Rango de fechas</summary>
          <div className="mt-2 grid grid-cols-2 gap-2 md:max-w-md">
            <Input type="date" name="desde" defaultValue={str(sp.desde)} aria-label="Desde" className="h-11 md:h-9" />
            <Input type="date" name="hasta" defaultValue={str(sp.hasta)} aria-label="Hasta" className="h-11 md:h-9" />
          </div>
        </details>
      </form>

      <div className="grid grid-cols-2 gap-2">
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Ingresos</p>
            <Money amount={fromCents(income)} className="text-lg font-semibold text-emerald-600 dark:text-emerald-400" />
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Gastos</p>
            <Money amount={fromCents(expense)} className="text-lg font-semibold text-red-600 dark:text-red-400" />
          </CardContent>
        </Card>
      </div>

      {txs.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No hay movimientos en este periodo.{" "}
            <Link href="/movimientos/rapido" className="font-medium text-foreground underline underline-offset-4">
              Registra un gasto
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {[...groups].map(([date, list]) => (
            <section key={date}>
              <h2 className="mb-1 text-xs font-medium text-muted-foreground uppercase">{formatDate(date)}</h2>
              <ul className="divide-y rounded-xl border bg-card">
                {list.map((t) => {
                  const cat = t.category_id ? catById.get(t.category_id) : undefined;
                  const acc = accById.get(t.account_id);
                  const signed = t.kind === "expense" ? -Number(t.amount) : Number(t.amount);
                  return (
                    <li key={t.id}>
                      <Link href={`/movimientos/${t.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50">
                        <CategoryIcon icon={cat?.icon ?? (t.kind === "adjustment" ? "wrench" : "tag")} color={cat?.color ?? "#64748b"} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {cat?.name ?? KIND_LABEL[t.kind]}
                            {t.note && <span className="font-normal text-muted-foreground"> · {t.note}</span>}
                          </p>
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            {acc?.name}
                            {acc?.type === "credit_card" && <Badge variant="outline" className="h-4 px-1 text-[10px]">tarjeta</Badge>}
                            {t.scheduled_id && <Badge variant="secondary" className="h-4 px-1 text-[10px]">programado</Badge>}
                          </p>
                        </div>
                        <Money amount={signed} currency={t.currency} tone signed className="text-sm font-medium" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {txs.length >= 500 && <p className="text-center text-xs text-muted-foreground">Mostrando los 500 más recientes. Usa filtros.</p>}
        </div>
      )}
    </div>
  );
}
