/**
 * Fechas de calendario como strings ISO `yyyy-MM-dd` (sin hora ni zona).
 * Toda la aritmética se hace en UTC para que el resultado no dependa de la TZ del proceso.
 */
import { APP_TIMEZONE } from "@/lib/config";

export type ISODate = string;

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

export function isISODate(value: string): value is ISODate {
  const m = ISO_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo);
}

export function parts(iso: ISODate): { year: number; month: number; day: number } {
  const m = ISO_RE.exec(iso);
  if (!m) throw new Error(`Fecha inválida: ${iso}`);
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

const pad = (n: number, len = 2) => String(n).padStart(len, "0");

/** month: 1-12 */
export function ymd(year: number, month: number, day: number): ISODate {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

/** Date en UTC 00:00 que representa ese día de calendario. */
export function toUTCDate(iso: ISODate): Date {
  const { year, month, day } = parts(iso);
  return new Date(Date.UTC(year, month - 1, day));
}

export function fromUTCDate(date: Date): ISODate {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso: ISODate, days: number): ISODate {
  return fromUTCDate(new Date(toUTCDate(iso).getTime() + days * DAY_MS));
}

export function diffDays(from: ISODate, to: ISODate): number {
  return Math.round((toUTCDate(to).getTime() - toUTCDate(from).getTime()) / DAY_MS);
}

/** 0 = domingo … 6 = sábado */
export function weekday(iso: ISODate): number {
  return toUTCDate(iso).getUTCDay();
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Día `day` del mes; si no existe (p. ej. 31 en abril) usa el último día. */
export function clampedDate(year: number, month: number, day: number): ISODate {
  return ymd(year, month, Math.min(day, daysInMonth(year, month)));
}

export function lastDayOfMonth(year: number, month: number): ISODate {
  return ymd(year, month, daysInMonth(year, month));
}

export function addMonthsYM(year: number, month: number, delta: number): { year: number; month: number } {
  const idx = year * 12 + (month - 1) + delta;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

/** `yyyy-MM` */
export function monthKey(iso: ISODate): string {
  return iso.slice(0, 7);
}

export function* eachDay(from: ISODate, to: ISODate): Generator<ISODate> {
  for (let d = from; d <= to; d = addDays(d, 1)) yield d;
}

export const maxDate = (a: ISODate, b: ISODate) => (a > b ? a : b);
export const minDate = (a: ISODate, b: ISODate) => (a < b ? a : b);

/** Fecha de hoy en America/Lima. */
export function todayInLima(now: Date = new Date()): ISODate {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
