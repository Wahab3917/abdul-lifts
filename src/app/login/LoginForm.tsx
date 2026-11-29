"use client";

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
              tab === t.id ? "border-chalk text-chalk" : "text-muted hover:text-soft border-transparent"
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
        <Button tone="red" type="submit" pending={pending} className="mt-6">
          {pending ? "Logging in…" : "Log in"}
        </Button>
        <FormMessage>{state?.error}</FormMessage>
        {tab === "coach" && (
          <p className="text-muted mt-8 text-center text-[15px]">Coaches join by invite from Abdul.</p>
        )}
      </form>
    </>
  );
}
