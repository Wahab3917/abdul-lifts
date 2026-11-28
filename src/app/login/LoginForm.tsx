"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { logIn } from "@/app/actions/auth";
import { Button, Field, FormMessage } from "@/components/Form";

const tabs = [
  { id: "lifter", label: "Lifter", placeholder: "abdul@…" },
  { id: "coach", label: "Coach", placeholder: "wasiq@…" },
] as const;

export function LoginForm() {
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("lifter");
  const [state, action, pending] = useActionState(logIn, null);
  const linkError = useSearchParams().get("error") === "link";

  const message =
    state?.error ??
    (linkError ? "That invite link has expired or was already used. Ask Abdul for a new one." : null);

  return (
    <>
      <div role="tablist" aria-label="Log in as" className="border-line mt-10 flex gap-8 border-b">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px min-h-11 border-b-2 pb-2 text-[17px] font-semibold ${
              tab === t.id ? "border-chalk text-chalk" : "text-muted border-transparent"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form action={action} className="mt-6">
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder={tabs.find((t) => t.id === tab)?.placeholder}
          required
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          className="mt-5"
          required
        />
        <Button tone="red" type="submit" disabled={pending} className="mt-6">
          {pending ? "Logging in…" : "Log in"}
        </Button>
        <FormMessage>{message}</FormMessage>
      </form>
    </>
  );
}
