"use client";

import { CalendarClock, Ellipsis, House, ListOrdered, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MORE_ITEMS } from "@/lib/nav";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/dashboard", label: "Inicio", icon: House },
  { href: "/movimientos", label: "Movimientos", icon: ListOrdered },
  { href: "/programados", label: "Programados", icon: CalendarClock },
  { href: "/mas", label: "Más", icon: Ellipsis },
];

const DESKTOP_ITEMS = [...ITEMS.slice(0, 3), ...MORE_ITEMS.slice(1)];

const isActive = (path: string, href: string) =>
  path === href ||
  path.startsWith(`${href}/`) ||
  (href === "/mas" && MORE_ITEMS.some((m) => path === m.href || path.startsWith(`${m.href}/`)));

/** Navegación superior (escritorio). */
export function TopNav() {
  const path = usePathname();
  return (
    <nav className="hidden items-center gap-1 md:flex">
      {DESKTOP_ITEMS.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
            isActive(path, i.href) && "bg-muted font-medium text-foreground",
          )}
        >
          {i.label}
        </Link>
      ))}
      <Link
        href="/movimientos/rapido"
        className="ml-2 inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/85"
      >
        <Plus className="size-4" /> Gasto
      </Link>
    </nav>
  );
}

/** Barra inferior con botón central de gasto rápido (celular). */
export function BottomNav() {
  const path = usePathname();
  const [a, b, c, d] = ITEMS;
  const item = (i: (typeof ITEMS)[number]) => {
    const Icon = i.icon;
    return (
      <Link
        key={i.href}
        href={i.href}
        className={cn(
          "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground",
          isActive(path, i.href) && "font-medium text-foreground",
        )}
      >
        <Icon className="size-5" />
        {i.label}
      </Link>
    );
  };
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <div className="mx-auto flex max-w-lg items-end">
        {item(a)}
        {item(b)}
        <div className="flex flex-1 justify-center">
          <Link
            href="/movimientos/rapido"
            aria-label="Registrar gasto rápido"
            className="-mt-5 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg active:scale-95"
          >
            <Plus className="size-7" />
          </Link>
        </div>
        {item(c)}
        {item(d)}
      </div>
    </nav>
  );
}
