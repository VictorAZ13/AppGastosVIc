import { Plus } from "lucide-react";
import Link from "next/link";
import { CategoryIcon } from "@/components/category-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { listCategories } from "@/lib/db/queries";
import type { CategoryRow } from "@/lib/db/types";

export const metadata = { title: "Categorías · Mis Finanzas" };

function Section({ title, items, kind }: { title: string; items: CategoryRow[]; kind: string }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-muted-foreground uppercase">{title}</h2>
        <Link href={`/categorias/nueva?tipo=${kind}`} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          + Agregar
        </Link>
      </div>
      <ul className="grid grid-cols-1 divide-y rounded-xl border bg-card sm:grid-cols-2 sm:divide-y-0">
        {items.map((c) => (
          <li key={c.id}>
            <Link href={`/categorias/${c.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50">
              <CategoryIcon icon={c.icon} color={c.color} />
              <span className="flex-1 truncate">{c.name}</span>
              {c.archived && <Badge variant="outline">archivada</Badge>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function CategoriesPage() {
  const all = await listCategories(undefined, true);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Categorías</h1>
        <Button render={<Link href="/categorias/nueva" />} nativeButton={false}>
          <Plus /> Nueva
        </Button>
      </div>
      <Section title="Gastos" kind="gasto" items={all.filter((c) => c.kind === "expense")} />
      <Section title="Ingresos" kind="ingreso" items={all.filter((c) => c.kind === "income")} />
      <p className="text-xs text-muted-foreground">Los presupuestos mensuales por categoría llegan en la Fase 6.</p>
    </div>
  );
}
