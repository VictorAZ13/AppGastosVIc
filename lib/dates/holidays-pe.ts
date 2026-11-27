import { addDays, ymd, type ISODate } from "./localDate";

export interface Holiday {
  date: ISODate;
  name: string;
}

/** Domingo de Pascua (algoritmo anónimo gregoriano / Meeus-Jones-Butcher). */
export function easterSunday(year: number): ISODate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymd(year, month, day);
}

/** Feriados nacionales de Perú (no incluye días no laborables decretados, que se agregan a mano). */
export function peruNationalHolidays(year: number): Holiday[] {
  const easter = easterSunday(year);
  const list: Holiday[] = [
    { date: ymd(year, 1, 1), name: "Año Nuevo" },
    { date: addDays(easter, -3), name: "Jueves Santo" },
    { date: addDays(easter, -2), name: "Viernes Santo" },
    { date: ymd(year, 5, 1), name: "Día del Trabajo" },
    { date: ymd(year, 6, 7), name: "Batalla de Arica y Día de la Bandera" },
    { date: ymd(year, 6, 29), name: "San Pedro y San Pablo" },
    { date: ymd(year, 7, 23), name: "Día de la Fuerza Aérea del Perú" },
    { date: ymd(year, 7, 28), name: "Fiestas Patrias" },
    { date: ymd(year, 7, 29), name: "Fiestas Patrias" },
    { date: ymd(year, 8, 6), name: "Batalla de Junín" },
    { date: ymd(year, 8, 30), name: "Santa Rosa de Lima" },
    { date: ymd(year, 10, 8), name: "Combate de Angamos" },
    { date: ymd(year, 11, 1), name: "Día de Todos los Santos" },
    { date: ymd(year, 12, 8), name: "Inmaculada Concepción" },
    { date: ymd(year, 12, 9), name: "Batalla de Ayacucho" },
    { date: ymd(year, 12, 25), name: "Navidad" },
  ];
  return list.sort((x, y) => x.date.localeCompare(y.date));
}

/** Seed: feriados nacionales 2026 y 2027. */
export const PERU_HOLIDAYS_SEED: Holiday[] = [...peruNationalHolidays(2026), ...peruNationalHolidays(2027)];
