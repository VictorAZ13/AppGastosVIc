import { notFound } from "next/navigation";
import { DeleteForm } from "@/components/delete-form";
import { listCategories } from "@/lib/db/queries";
import { deleteCategory, updateCategory } from "../actions";
import { CategoryForm } from "../category-form";

export const metadata = { title: "Editar categoría · Mis Finanzas" };

export default async function EditCategoryPage({ params }: PageProps<"/categorias/[id]">) {
  const { id } = await params;
  const category = (await listCategories(undefined, true)).find((c) => c.id === id);
  if (!category) notFound();
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6">
      <h1 className="text-xl font-semibold">Editar categoría</h1>
      <CategoryForm action={updateCategory.bind(null, category.id)} initial={category} />
      <DeleteForm
        action={deleteCategory.bind(null, category.id)}
        message={`¿Eliminar "${category.name}"? Sus movimientos quedarán sin categoría. Si prefieres conservarla, archívala.`}
        label="Eliminar categoría"
      />
    </div>
  );
}
