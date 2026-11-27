import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata = { title: "Ingresar · Mis Finanzas" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Mis Finanzas</CardTitle>
          <CardDescription>Ingresa con un enlace mágico enviado a tu correo.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {error && (
            <p className="text-sm text-destructive" role="alert">
              El enlace no es válido o expiró. Pide uno nuevo.
            </p>
          )}
          <LoginForm />
        </CardContent>
      </Card>
    </main>
  );
}
