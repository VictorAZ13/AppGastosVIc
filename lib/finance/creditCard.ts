import { addMonthsYM, clampedDate, parts, type ISODate } from "@/lib/dates/localDate";

export interface CardTerms {
  /** Día de corte (1-31; si el mes no lo tiene, último día). */
  closingDay: number;
  /** Día de pago (1-31). */
  paymentDay: number;
}

export interface CardCycle {
  closingDate: ISODate;
  paymentDate: ISODate;
}

/**
 * Ciclo al que pertenece una compra: el corte es el primer día de corte >= fecha de compra
 * (una compra el mismo día del corte entra en ese ciclo), y el pago es el primer día de pago
 * estrictamente posterior al corte.
 */
export function cardCycle(purchaseDate: ISODate, terms: CardTerms): CardCycle {
  const p = parts(purchaseDate);
  let closingDate = clampedDate(p.year, p.month, terms.closingDay);
  if (closingDate < purchaseDate) {
    const n = addMonthsYM(p.year, p.month, 1);
    closingDate = clampedDate(n.year, n.month, terms.closingDay);
  }
  const c = parts(closingDate);
  let paymentDate = clampedDate(c.year, c.month, terms.paymentDay);
  if (paymentDate <= closingDate) {
    const n = addMonthsYM(c.year, c.month, 1);
    paymentDate = clampedDate(n.year, n.month, terms.paymentDay);
  }
  return { closingDate, paymentDate };
}
