"use client";

import { useActionState } from "react";
import { ConfirmSubmit } from "@/components/confirm-submit";
import type { FormState } from "@/lib/actions";

export function DeleteForm({
  action,
  message,
  label,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  message: string;
  label: string;
}) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-col gap-2 border-t pt-4">
      <ConfirmSubmit message={message} className="w-full">
        {label}
      </ConfirmSubmit>
      {state.error && (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
