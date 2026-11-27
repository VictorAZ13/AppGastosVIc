import { penultimateBusinessDayOfMonth, toHolidaySet } from "./businessDays";
import { toUTCDate, type ISODate } from "./localDate";

/**
 * Día de pago del sueldo: el día hábil anterior al último día hábil del mes.
 * 1. Último día del mes → retroceder hasta un día hábil (`lastBusinessDay`).
 * 2. Desde ahí, retroceder al día hábil anterior (`payday`).
 */
export function getPaydayISO(year: number, month: number, holidays: Iterable<ISODate>): ISODate {
  return penultimateBusinessDayOfMonth(year, month, toHolidaySet(holidays));
}

/**
 * Igual que `getPaydayISO` pero devuelve un `Date` a las 00:00 UTC de ese día de calendario.
 * `month` va de 1 a 12.
 */
export function getPayday(year: number, month: number, holidays: Iterable<ISODate>): Date {
  return toUTCDate(getPaydayISO(year, month, holidays));
}
