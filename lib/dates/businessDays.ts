import { addDays, lastDayOfMonth, weekday, type ISODate } from "./localDate";

/** Conjunto de feriados (ISO `yyyy-MM-dd`). */
export type Holidays = ReadonlySet<ISODate>;

export function toHolidaySet(holidays: Iterable<ISODate> = []): Holidays {
  return holidays instanceof Set ? holidays : new Set(holidays);
}

/** Lunes a viernes que no es feriado. */
export function isBusinessDay(date: ISODate, holidays: Holidays): boolean {
  const w = weekday(date);
  return w !== 0 && w !== 6 && !holidays.has(date);
}

function walk(from: ISODate, step: 1 | -1, holidays: Holidays): ISODate {
  let d = from;
  for (let i = 0; i < 366; i++) {
    if (isBusinessDay(d, holidays)) return d;
    d = addDays(d, step);
  }
  throw new Error(`No se encontró día hábil cerca de ${from}`);
}

export const businessDayOnOrBefore = (date: ISODate, h: Holidays) => walk(date, -1, h);
export const businessDayOnOrAfter = (date: ISODate, h: Holidays) => walk(date, 1, h);
/** Día hábil estrictamente anterior. */
export const previousBusinessDay = (date: ISODate, h: Holidays) => walk(addDays(date, -1), -1, h);
/** Día hábil estrictamente posterior. */
export const nextBusinessDay = (date: ISODate, h: Holidays) => walk(addDays(date, 1), 1, h);

export function lastBusinessDayOfMonth(year: number, month: number, h: Holidays): ISODate {
  return businessDayOnOrBefore(lastDayOfMonth(year, month), h);
}

/** Día hábil anterior al último día hábil del mes (regla del sueldo). */
export function penultimateBusinessDayOfMonth(year: number, month: number, h: Holidays): ISODate {
  return previousBusinessDay(lastBusinessDayOfMonth(year, month, h), h);
}
