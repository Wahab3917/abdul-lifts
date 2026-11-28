"use client";

import { useActionState } from "react";
import { setPassword } from "@/app/actions/auth";
import { Button, Field, FormMessage } from "@/components/Form";

export function SetPasswordForm() {
  const [state, action, pending] = useActionState(setPassword, null);

  return (
    <form action={action} className="mt-8">
      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
      />
      <Button type="submit" disabled={pending} className="mt-6">
        {pending ? "Saving…" : "Save password"}
      </Button>
      <FormMessage>{state?.error}</FormMessage>
    </form>
  );
}
