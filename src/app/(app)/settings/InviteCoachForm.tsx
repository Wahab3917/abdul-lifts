"use client";

import { useActionState } from "react";
import { Button, Field, FormMessage } from "@/components/Form";
import { inviteCoach } from "./actions";

export function InviteCoachForm() {
  const [state, action, pending] = useActionState(inviteCoach, null);

  return (
    <form action={action} className="mt-6">
      <Field label="Coach's name" name="name" autoComplete="off" placeholder="Wasiq" />
      <Field
        label="Coach's email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="off"
        className="mt-5"
        required
      />
      <Button type="submit" disabled={pending} className="mt-6">
        {pending ? "Sending…" : "Invite coach"}
      </Button>
      <FormMessage>{state?.error ?? state?.ok}</FormMessage>
    </form>
  );
}
