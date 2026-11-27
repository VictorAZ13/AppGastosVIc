import { createAccount } from "../actions";
import { AccountForm } from "../account-form";

export const metadata = { title: "Nueva cuenta · Mis Finanzas" };

export default function NewAccountPage() {
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-4 text-xl font-semibold">Nueva cuenta</h1>
      <AccountForm action={createAccount} />
    </div>
  );
}
