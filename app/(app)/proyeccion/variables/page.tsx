import { loadProjection } from "@/lib/db/projection";
import { fromCents } from "@/lib/finance/money";
import { VariablesForm } from "./variables-form";

export const metadata = { title: "Gasto variable estimado · Mis Finanzas" };

export default async function VariablesPage() {
  const data = await loadProjection({ months: 1 });
  if (!data) return null;
  const byId = new Map(data.variables.map((v) => [v.categoryId, v]));
  const rows = data.categories
    .filter((c) => !c.archived)
    .map((c) => {
      const v = byId.get(c.id);
      return {
        id: c.id,
        name: c.name,
        icon: c.icon,
        color: c.color,
        average: fromCents(v?.averageCents ?? 0),
        override: v?.overrideCents != null ? fromCents(v.overrideCents) : null,
      };
    });
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Gasto variable estimado</h1>
        <p className="text-sm text-muted-foreground">
          Cuánto esperas gastar al mes en cada categoría, sin contar los programados. Vacío = usar el promedio de los
          últimos 3 meses. En el mes actual solo se proyecta lo que falta gastar.
        </p>
      </div>
      <VariablesForm rows={rows} />
    </div>
  );
}
