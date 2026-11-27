import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { APP_TIMEZONE, type Currency } from "./config";

const numberFmt = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** `S/ 1,234.56` · `US$ 21.85` · negativos: `-S/ 1,234.56` */
export function formatMoney(amount: number, currency: Currency = "PEN"): string {
  const symbol = currency === "PEN" ? "S/" : "US$";
  const sign = amount < 0 ? "-" : "";
  return `${sign}${symbol} ${numberFmt.format(Math.abs(amount))}`;
}

/** `dd/MM/yyyy` en zona America/Lima. Acepta Date o string ISO `yyyy-MM-dd`. */
export function formatDate(date: Date | string): string {
  if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [y, m, d] = date.split("-");
    return `${d}/${m}/${y}`;
  }
  return format(new TZDate(new Date(date), APP_TIMEZONE), "dd/MM/yyyy");
}
