"use client";

import { Button } from "@/components/ui/button";

/** Botón submit que pide confirmación antes de enviar. */
export function ConfirmSubmit({
  message,
  children,
  variant = "destructive",
  className,
}: {
  message: string;
  children: React.ReactNode;
  variant?: "destructive" | "outline" | "ghost";
  className?: string;
}) {
  return (
    <Button
      type="submit"
      variant={variant}
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </Button>
  );
}
