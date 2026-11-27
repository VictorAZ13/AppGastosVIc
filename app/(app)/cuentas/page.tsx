import { Plus } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getSettings, listAccounts } from "@/lib/db/queries";
import { ACCOUNT_TYPE_LABEL } from "@/lib/db/types";

export const metadata = { title: "Cuentas · Mis Finanzas" };

export default async function AccountsPage() {
  const [settings, accounts] = await Promise.all([getSettings(), listAccounts(true)]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Cuentas</h1>
        <Button render={<Link href="/cuentas/nueva" />} nativeButton={false}>
          <Plus /> Nueva
        </Button>
      </div>
      <ul className="divide-y rounded-xl border bg-card">
        {accounts.map((a) => (
          <li key={a.id}>
            <Link href={`/cuentas/${a.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/50">
              <div className="min-w-0">
                <p className="truncate font-medium">{a.name}</p>
                <p className="text-xs text-muted-foreground">
                  {ACCOUNT_TYPE_LABEL[a.type]}
                  {a.type === "credit_card" && ` · corte ${a.closing_day}, pago ${a.payment_day}`}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                {settings?.default_account_id === a.id && <Badge variant="secondary">por defecto</Badge>}
                {a.archived && <Badge variant="outline">archivada</Badge>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
