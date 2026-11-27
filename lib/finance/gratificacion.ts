import { businessDayOnOrBefore, type Holidays } from "@/lib/dates/businessDays";
import { addMonthsYM, ymd, type ISODate } from "@/lib/dates/localDate";
import { fromCents, roundHalfAwayFromZero, toCents } from "./money";

/**
 * Gratificación estimada (bruta) = sueldo × (meses completos / 6) × 1.09
 * (incluye la bonificación extraordinaria del 9%). Redondeado a céntimos.
 */
export function estimateGratificacion(salary: number, monthsWorked: number): number {
  const months = Math.min(6, Math.max(0, Math.floor(monthsWorked)));
  return fromCents(roundHalfAwayFromZero((toCents(salary) * months * 109) / 600));
}

/** Fecha de pago: 15 de julio/diciembre o el día hábil anterior. */
export function gratificacionPayDate(year: number, month: 7 | 12, h: Holidays): ISODate {
  return businessDayOnOrBefore(ymd(year, month, 15), h);
}

/**
 * Meses calendario completos del semestre (ene–jun para julio, jul–dic para diciembre) en los que
 * ya se trabajaba: un mes cuenta si la fecha de ingreso es el día 1 de ese mes o antes.
 */
export function completeMonthsInSemester(hireDate: ISODate, year: number, payMonth: 7 | 12): number {
  const firstMonth = payMonth === 7 ? 1 : 7;
  let count = 0;
  for (let i = 0; i < 6; i++) {
    const { year: y, month: m } = addMonthsYM(year, firstMonth, i);
    if (hireDate <= ymd(y, m, 1)) count++;
  }
  return count;
}
