import { createCategory } from "../actions";
import { CategoryForm } from "../category-form";

export const metadata = { title: "Nueva categoría · Mis Finanzas" };

export default async function NewCategoryPage({ searchParams }: PageProps<"/categorias/nueva">) {
  const { tipo } = await searchParams;
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-4 text-xl font-semibold">Nueva categoría</h1>
      <CategoryForm action={createCategory} defaultKind={tipo === "ingreso" ? "income" : "expense"} />
    </div>
  );
}
