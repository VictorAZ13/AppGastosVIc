import type { Currency } from "@/lib/config";

/** Montos internos siempre en céntimos enteros (nunca float). */
export type Cents = number;

const DEC_RE = /^([+-])?(\d+)(?:\.(\d+))?$/;

/**
 * Convierte "1234.56" | 1234.56 a céntimos, redondeando a 2 decimales (half away from zero).
 * Postgres `numeric` llega desde Supabase como string: se parsea sin pasar por float.
 */
export function toCents(value: number | string): Cents {
  const str = typeof value === "number" ? value.toFixed(10) : value.trim().replace(/,/g, "");
  const m = DEC_RE.exec(str);
  if (!m) throw new Error(`Monto inválido: ${value}`);
  const sign = m[1] === "-" ? -1 : 1;
  const frac = (m[3] ?? "").padEnd(3, "0");
  let cents = Number(m[2]) * 100 + Number(frac.slice(0, 2));
  if (Number(frac[2]) >= 5) cents += 1;
  return cents === 0 ? 0 : sign * cents;
}

export function fromCents(cents: Cents): number {
  return cents / 100;
}

/** Para escribir en columnas numeric(12,2): "1234.56" */
export function centsToDecimalString(cents: Cents): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function roundHalfAwayFromZero(x: number): number {
  return Math.sign(x) * Math.round(Math.abs(x));
}

export interface FxRates {
  /** Soles por 1 USD, p. ej. 3.75 */
  usdToPen: number;
}

export function toPEN(cents: Cents, currency: Currency, fx: FxRates): Cents {
  if (currency === "PEN") return cents;
  // El tipo de cambio tiene pocos decimales: se escala a entero para no acumular error de float.
  const rateMicro = Math.round(fx.usdToPen * 1_000_000);
  return roundHalfAwayFromZero((cents * rateMicro) / 1_000_000);
}

export const sumCents = (values: Iterable<Cents>): Cents => {
  let total = 0;
  for (const v of values) total += v;
  return total;
};

/** Reparte `total` céntimos en `parts` partes enteras que suman exactamente `total`. */
export function splitEvenly(total: Cents, parts: number): Cents[] {
  if (parts <= 0) return [];
  const sign = total < 0 ? -1 : 1;
  const abs = Math.abs(total);
  const base = Math.floor(abs / parts);
  const rem = abs % parts;
  return Array.from({ length: parts }, (_, i) => sign * (base + (i < rem ? 1 : 0)));
}

/**
 * Interpreta lo que escribe el usuario: "1,234.56", "1234.5", "12,50" (coma decimal del teclado
 * en español), "S/ 20". Devuelve céntimos o null si no es un número válido.
 */
export function parseAmountInput(raw: string): Cents | null {
  let s = raw.replace(/s\/|us\$|\$|\s/gi, "");
  if (!s) return null;
  const hasDot = s.includes(".");
  const commas = (s.match(/,/g) ?? []).length;
  if (!hasDot && commas === 1 && /,\d{1,2}$/.test(s)) s = s.replace(",", ".");
  else if (commas > 0) {
    // Coma como separador de miles: debe tener grupos de 3 dígitos.
    if (!/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) return null;
    s = s.replace(/,/g, "");
  }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return toCents(s);
}
