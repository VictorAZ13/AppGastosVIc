import { z } from "zod";
import {
  businessDayOnOrAfter,
  businessDayOnOrBefore,
  lastBusinessDayOfMonth,
  penultimateBusinessDayOfMonth,
  type Holidays,
} from "./businessDays";
import { addDays, addMonthsYM, clampedDate, parts, weekday, type ISODate } from "./localDate";

/** Qué hacer si la fecha calculada cae en día no hábil. */
export const dayAdjustSchema = z.enum(["none", "previous", "next"]);
export type DayAdjust = z.infer<typeof dayAdjustSchema>;

export const recurrenceRuleSchema = z.discriminatedUnion("type", [
  /** Día X de cada mes; si no existe ese día usa el último del mes. */
  z.object({
    type: z.literal("fixed_day"),
    day: z.number().int().min(1).max(31),
    adjust: dayAdjustSchema.optional(),
  }),
  /** Día hábil anterior al último día hábil (sueldo). */
  z.object({ type: z.literal("penultimate_business_day") }),
  z.object({ type: z.literal("last_business_day") }),
  /** Cada semana; weekday 0 = domingo … 6 = sábado. */
  z.object({ type: z.literal("weekly"), weekday: z.number().int().min(0).max(6) }),
  /** Fecha fija anual (gratificaciones: 15 de julio/diciembre con adjust "previous"). */
  z.object({
    type: z.literal("yearly"),
    month: z.number().int().min(1).max(12),
    day: z.number().int().min(1).max(31),
    adjust: dayAdjustSchema.optional(),
  }),
]);
export type RecurrenceRule = z.infer<typeof recurrenceRuleSchema>;

export interface Schedule {
  rule: RecurrenceRule;
  startDate: ISODate;
  /** Inclusive. */
  endDate?: ISODate | null;
  /** Número total de ocurrencias desde startDate (cuotas). */
  installments?: number | null;
}

export interface Occurrence {
  date: ISODate;
  /** 1-based: número de cuota / ocurrencia desde el inicio. */
  index: number;
}

function adjust(date: ISODate, mode: DayAdjust | undefined, h: Holidays): ISODate {
  if (mode === "previous") return businessDayOnOrBefore(date, h);
  if (mode === "next") return businessDayOnOrAfter(date, h);
  return date;
}

/** Fechas candidatas en orden ascendente a partir del periodo de startDate (sin filtrar). */
function* candidates(rule: RecurrenceRule, start: ISODate, h: Holidays): Generator<ISODate> {
  const s = parts(start);
  switch (rule.type) {
    case "weekly": {
      let d = addDays(start, (rule.weekday - weekday(start) + 7) % 7);
      for (;;) {
        yield d;
        d = addDays(d, 7);
      }
    }
    case "yearly": {
      for (let y = s.year; ; y++) yield adjust(clampedDate(y, rule.month, rule.day), rule.adjust, h);
    }
    default: {
      for (let i = 0; ; i++) {
        const { year, month } = addMonthsYM(s.year, s.month, i);
        if (rule.type === "fixed_day") yield adjust(clampedDate(year, month, rule.day), rule.adjust, h);
        else if (rule.type === "last_business_day") yield lastBusinessDayOfMonth(year, month, h);
        else yield penultimateBusinessDayOfMonth(year, month, h);
      }
    }
  }
}

/** Todas las ocurrencias desde startDate (posiblemente infinitas: el consumidor debe cortar). */
export function* iterateOccurrences(schedule: Schedule, h: Holidays): Generator<Occurrence> {
  const { rule, startDate, endDate, installments } = schedule;
  if (installments != null && installments <= 0) return;
  let index = 0;
  for (const date of candidates(rule, startDate, h)) {
    if (date < startDate) continue;
    if (endDate && date > endDate) return;
    index++;
    yield { date, index };
    if (installments != null && index >= installments) return;
  }
}

/** Ocurrencias con fecha en [from, to] (inclusive). */
export function occurrencesBetween(schedule: Schedule, from: ISODate, to: ISODate, h: Holidays): Occurrence[] {
  const out: Occurrence[] = [];
  for (const o of iterateOccurrences(schedule, h)) {
    if (o.date > to) break;
    if (o.date >= from) out.push(o);
  }
  return out;
}

/** Las próximas `count` ocurrencias con fecha >= from. */
export function nextOccurrences(schedule: Schedule, from: ISODate, count: number, h: Holidays): Occurrence[] {
  const out: Occurrence[] = [];
  if (count <= 0) return out;
  for (const o of iterateOccurrences(schedule, h)) {
    if (o.date < from) continue;
    out.push(o);
    if (out.length >= count) break;
  }
  return out;
}

export function isFiniteSchedule(schedule: Schedule): boolean {
  return schedule.installments != null || Boolean(schedule.endDate);
}

/** Todas las ocurrencias de un programado finito (con cuotas o fecha de fin). */
export function allOccurrences(schedule: Schedule, h: Holidays): Occurrence[] {
  if (!isFiniteSchedule(schedule)) throw new Error("El programado no tiene fin");
  return [...iterateOccurrences(schedule, h)];
}
