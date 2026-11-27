import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { MORE_ITEMS } from "@/lib/nav";
import { getPending } from "@/lib/db/pending";

export const metadata = { title: "Más · Mis Finanzas" };

export default async function MorePage() {
  const pending = (await getPending()).length;
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Más</h1>
      <ul className="divide-y rounded-xl border bg-card">
        {MORE_ITEMS.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="flex items-center justify-between px-4 py-3.5 hover:bg-muted/50">
              <span>
                {i.label}
                {i.href === "/pendientes" && pending > 0 && (
                  <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{pending}</span>
                )}
              </span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">Configuración (feriados, tipo de cambio, saldo mínimo, CSV) llega en la Fase 6. Gasto variable estimado: Proyección → editar.</p>
    </div>
  );
}
