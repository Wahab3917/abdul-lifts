import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Barbell } from "@/components/Barbell";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in to Abdul Lifts" };

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-md pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div className="px-safe">
        <Link
          href="/"
          aria-label="Back to home"
          className="text-soft hover:text-chalk -ml-2.5 flex size-11 items-center justify-center rounded-full active:opacity-70"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m15 5-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </div>
      <Barbell className="mt-4" />
      <div className="px-safe mt-12">
        <h1 className="font-display text-[76px] leading-[0.88] font-extrabold uppercase">
          Abdul
          <br />
          Lifts
        </h1>
        <p className="text-muted mt-6 text-[17px]">Training videos and coach reviews.</p>

        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
