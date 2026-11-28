"use client";

import { useActionState } from "react";
import { Button, Field, FormMessage } from "@/components/Form";
import { addCoach } from "./actions";

export function AddCoachForm() {
  const [state, action, pending] = useActionState(addCoach, null);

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
        {pending ? "Adding…" : "Add coach"}
      </Button>

      {state?.password ? (
        <div role="status" className="border-line mt-6 border-t pt-5">
          <p className="text-[15px]">
            Coach added. Share these with them in person; this password won&apos;t be shown again.
          </p>
          <dl className="mt-4 space-y-3">
            <div>
              <dt className="text-muted text-[13px]">Email</dt>
              <dd className="text-[16px] font-semibold select-all">{state.email}</dd>
            </div>
            <div>
              <dt className="text-muted text-[13px]">Password</dt>
              <dd className="font-display text-[28px] leading-tight font-bold tracking-wide select-all">
                {state.password}
              </dd>
            </div>
          </dl>
          <p className="text-muted mt-3 text-[14px]">
            They can change it after logging in.
          </p>
        </div>
      ) : (
        <FormMessage>{state?.error}</FormMessage>
      )}
    </form>
  );
}
