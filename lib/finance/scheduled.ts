import type { Holidays } from "@/lib/dates/businessDays";
import type { ISODate } from "@/lib/dates/localDate";
import { allOccurrences, occurrencesBetween, type Occurrence } from "@/lib/dates/recurrence";
import type { Cents } from "./money";
import type { ScheduledItem } from "./types";

/** Clave de una ocurrencia confirmada u omitida. */
export const occurrenceKey = (scheduledId: string, date: ISODate) => `${scheduledId}|${date}`;

/** Monto vigente en una fecha según el historial (el cambio más reciente con effectiveFrom <= date). */
export function amountOn(item: Pick<ScheduledItem, "amountCents" | "amountHistory">, date: ISODate): Cents {
  let best: { effectiveFrom: ISODate; amountCents: Cents } | undefined;
  for (const c of item.amountHistory ?? []) {
    if (c.effectiveFrom <= date && (!best || c.effectiveFrom > best.effectiveFrom)) best = c;
  }
  return best ? best.amountCents : item.amountCents;
}

export interface PendingOccurrence extends Occurrence {
  item: ScheduledItem;
  amountCents: Cents;
}

/**
 * Ocurrencias con fecha en [from, today] que no fueron confirmadas ni omitidas.
 * `from` normalmente es la fecha del saldo inicial.
 */
export function pendingOccurrences(
  items: readonly ScheduledItem[],
  handled: ReadonlySet<string>,
  from: ISODate,
  today: ISODate,
  h: Holidays,
): PendingOccurrence[] {
  const out: PendingOccurrence[] = [];
  for (const item of items) {
    for (const o of occurrencesBetween(item, from, today, h)) {
      if (handled.has(occurrenceKey(item.id, o.date))) continue;
      out.push({ ...o, item, amountCents: amountOn(item, o.date) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export interface PrepaymentResult {
  /** Cambios a guardar en el programado. */
  patch: { installments?: number; endDate?: ISODate };
  /** Cuotas que se cancelan por adelantado (las últimas). */
  removed: Occurrence[];
  /** Total a pagar ahora por esas cuotas. */
  amountCents: Cents;
  remainingAfter: number;
}

/**
 * Adelantar `count` cuotas (o cancelar todo con "all") de un programado finito.
 * Se eliminan las últimas cuotas futuras (fecha > asOf); las próximas siguen igual.
 */
export function prepayInstallments(
  item: ScheduledItem,
  asOf: ISODate,
  count: number | "all",
  h: Holidays,
): PrepaymentResult {
  const future = allOccurrences(item, h).filter((o) => o.date > asOf);
  const k = count === "all" ? future.length : Math.min(Math.max(0, Math.floor(count)), future.length);
  const removed = future.slice(future.length - k);
  const remainingAfter = future.length - k;
  const amountCents = removed.reduce((s, o) => s + amountOn(item, o.date), 0);

  const patch: PrepaymentResult["patch"] = {};
  if (item.installments != null) patch.installments = item.installments - k;
  else patch.endDate = remainingAfter > 0 ? future[remainingAfter - 1].date : asOf;

  return { patch, removed, amountCents, remainingAfter };
}
