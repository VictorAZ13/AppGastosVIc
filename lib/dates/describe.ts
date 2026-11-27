import { formatDate } from "@/lib/format";
import type { RecurrenceRule, Schedule } from "./recurrence";

export const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
export const MONTH_NAMES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

const ADJUST_TEXT = { previous: " (o día hábil anterior)", next: " (o día hábil siguiente)", none: "" };

/** Descripción en español de la regla de fecha. */
export function describeRule(rule: RecurrenceRule): string {
  switch (rule.type) {
    case "fixed_day":
      return `Día ${rule.day} de cada mes${ADJUST_TEXT[rule.adjust ?? "none"]}`;
    case "penultimate_business_day":
      return "Penúltimo día hábil del mes";
    case "last_business_day":
      return "Último día hábil del mes";
    case "weekly":
      return `Cada ${WEEKDAYS[rule.weekday]}`;
    case "yearly":
      return `Cada ${rule.day} de ${MONTH_NAMES[rule.month - 1]}${ADJUST_TEXT[rule.adjust ?? "none"]}`;
  }
}

/** "hasta 20/05/2027" · "12 cuotas" · "sin fin" */
export function describeEnd(s: Pick<Schedule, "endDate" | "installments">): string {
  if (s.installments != null) return `${s.installments} cuota${s.installments === 1 ? "" : "s"}`;
  if (s.endDate) return `hasta ${formatDate(s.endDate)}`;
  return "sin fecha de fin";
}
