import type { Metadata } from "next";
import { Suspense } from "react";
import { Barbell } from "@/components/Barbell";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in to Abdul Lifts" };

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-md pt-[max(3rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <Barbell />
      <div className="px-safe mt-12">
        <h1 className="font-display text-[76px] leading-[0.88] font-extrabold uppercase">
          Abdul
          <br />
          Lifts
        </h1>
        <p className="text-muted mt-4 text-[17px]">Training videos and coach reviews.</p>

        <Suspense>
          <LoginForm />
        </Suspense>

        <p className="text-muted mt-12 text-center text-[15px]">
          Coaches join by invite from Abdul.
        </p>
      </div>
    </main>
  );
}
