import { redirect } from "next/navigation";
import { todayInLima } from "@/lib/dates/localDate";
import { getSettings } from "@/lib/db/queries";
import { requireUser } from "@/lib/supabase/server";
import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Bienvenido · Mis Finanzas" };

export default async function OnboardingPage() {
  await requireUser();
  if (await getSettings()) redirect("/dashboard");
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 p-4 pb-10">
      <h1 className="mb-1 text-2xl font-semibold">Configuremos tu cuenta</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Crearemos tus cuentas, categorías básicas y los feriados de Perú 2026–2027.
      </p>
      <OnboardingForm today={todayInLima()} />
    </main>
  );
}
