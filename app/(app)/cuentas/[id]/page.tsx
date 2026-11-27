import { notFound } from "next/navigation";
import { DeleteForm } from "@/components/delete-form";
import { getSettings, listAccounts } from "@/lib/db/queries";
import { deleteAccount, updateAccount } from "../actions";
import { AccountForm } from "../account-form";

export const metadata = { title: "Editar cuenta · Mis Finanzas" };

export default async function EditAccountPage({ params }: PageProps<"/cuentas/[id]">) {
  const { id } = await params;
  const [settings, accounts] = await Promise.all([getSettings(), listAccounts(true)]);
  const account = accounts.find((a) => a.id === id);
  if (!account) notFound();
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6">
      <h1 className="text-xl font-semibold">Editar cuenta</h1>
      <AccountForm
        action={updateAccount.bind(null, account.id)}
        initial={account}
        isDefault={settings?.default_account_id === account.id}
      />
      <DeleteForm
        action={deleteAccount.bind(null, account.id)}
        message={`¿Eliminar la cuenta "${account.name}"? Solo es posible si no tiene movimientos.`}
        label="Eliminar cuenta"
      />
    </div>
  );
}
