import Link from "next/link";
import { redirect } from "next/navigation";
import { BottomNav, TopNav } from "@/components/app-nav";
import { Button } from "@/components/ui/button";
import { getSettings } from "@/lib/db/queries";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  const settings = await getSettings();
  if (!settings) redirect("/onboarding");

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
          <Link href="/dashboard" className="font-semibold">
            Mis Finanzas
          </Link>
          <div className="flex items-center gap-2">
            <TopNav />
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="ghost" size="sm">
                Salir
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 pb-28 md:pb-8">{children}</main>
      <BottomNav />
    </div>
  );
}
