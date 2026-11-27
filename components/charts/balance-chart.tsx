"use client";

import { Area, AreaChart, CartesianGrid, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { formatMoney } from "@/lib/format";

export interface BalancePoint {
  date: string;
  /** soles */
  balance: number;
}

const short = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const compact = (v: number) =>
  Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })}k` : String(Math.round(v));

/** Saldo proyectado día a día (una serie) con línea de saldo mínimo. */
export function BalanceChart({
  data,
  minBalance,
  height = 260,
  compactAxis = false,
}: {
  data: BalancePoint[];
  minBalance?: number;
  height?: number;
  compactAxis?: boolean;
}) {
  const values = data.map((d) => d.balance);
  // Eje desde 0 salvo que haya saldos negativos (o un mínimo negativo); el tope lo redondea Recharts.
  const lowest = Math.min(...values, minBalance ?? 0);
  const floor = lowest < 0 ? Math.floor((lowest * 1.1) / 100) * 100 : 0;

  return (
    <div className="balance-chart w-full" style={{ height }}>
        <AreaChart responsive data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} style={{ width: "100%", height }}>
          <defs>
            <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-line)" stopOpacity={0.18} />
              <stop offset="100%" stopColor="var(--chart-line)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeWidth={1} />
          <XAxis
            dataKey="date"
            tickFormatter={short}
            minTickGap={28}
            tick={{ fill: "var(--chart-ink)", fontSize: 11 }}
            axisLine={{ stroke: "var(--chart-axis)" }}
            tickLine={false}
          />
          <YAxis
            domain={[floor, "auto"]}
            tickFormatter={compact}
            width={compactAxis ? 36 : 48}
            tick={{ fill: "var(--chart-ink)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          {floor < 0 && <ReferenceLine y={0} stroke="var(--chart-axis)" />}
          {minBalance != null && minBalance !== 0 && (
            <ReferenceLine
              y={minBalance}
              stroke="var(--chart-critical)"
              strokeDasharray="4 4"
              label={{ value: "mínimo", position: "insideTopLeft", fill: "var(--chart-ink)", fontSize: 11 }}
            />
          )}
          <Tooltip
            cursor={{ stroke: "var(--chart-axis)", strokeWidth: 1 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as BalancePoint;
              return (
                <div className="rounded-md border bg-popover px-2.5 py-1.5 text-xs shadow-md">
                  <p className="text-muted-foreground">{`${p.date.slice(8, 10)}/${p.date.slice(5, 7)}/${p.date.slice(0, 4)}`}</p>
                  <p className="font-medium tabular-nums">{formatMoney(p.balance)}</p>
                </div>
              );
            }}
          />
          <Area
            type="linear"
            dataKey="balance"
            stroke="var(--chart-line)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            fill="url(#balanceFill)"
            activeDot={{ r: 4, stroke: "var(--background)", strokeWidth: 2, fill: "var(--chart-line)" }}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
    </div>
  );
}
