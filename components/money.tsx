import type { Currency } from "@/lib/config";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Monto formateado. `tone` colorea según signo. */
export function Money({
  amount,
  currency = "PEN",
  tone = false,
  signed = false,
  className,
}: {
  amount: number;
  currency?: Currency;
  tone?: boolean;
  signed?: boolean;
  className?: string;
}) {
  const text = formatMoney(amount, currency);
  return (
    <span
      className={cn(
        "tabular-nums whitespace-nowrap",
        tone && amount > 0 && "text-emerald-600 dark:text-emerald-400",
        tone && amount < 0 && "text-red-600 dark:text-red-400",
        className,
      )}
    >
      {signed && amount > 0 ? "+" : ""}
      {text}
    </span>
  );
}
