import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatMoney } from "@/lib/format";

export const metadata = { title: "Dashboard · Mis Finanzas" };

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <Card>
        <CardHeader>
          <CardTitle>Saldo actual</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-semibold tabular-nums">{formatMoney(0)}</p>
          <p className="text-sm text-muted-foreground">Al {formatDate(new Date())} · próximamente (Fase 5)</p>
        </CardContent>
      </Card>
    </div>
  );
}
